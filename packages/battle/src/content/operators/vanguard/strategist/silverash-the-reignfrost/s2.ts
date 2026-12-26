import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { sort } from "../../../../../core/battle/deployment/deck/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import * as effects from "../../../../../core/effect/index.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { invisibleImmunity, invisibleRestriction } from "../../../../../core/effects/visibility.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasDirection,
    type Directional,
} from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import * as paid from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { changePrice, left, neighbor } from "./deck.js";
import type { Parameters } from "./parameters.js";
import { findEye } from "./summons/eye.js";
import type { SilverAsh } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Host = Unit & Offense & Sided & Directional;

const id = "silverash-the-reignfrost/entry-slash";

function deploymentRange(self: Host, skill: Skill) {
    const [x, y] = self.occupancy.tile;
    const offsets = skill.range.map((tile) => Tile.rotate(tile, self.occupancy.direction));

    return (target: Unit) => {
        const [tx, ty] = World.toTile(target.position);

        return offsets.some(([dx, dy]) => x + dx === tx && y + dy === ty);
    };
}

function slash(
    battle: BattleState,
    self: Host,
    skill: Skill,
    inRange: (target: Unit) => boolean,
    hit: Pick<damage.Request, "source" | "attackHit">,
) {
    const candidates = all(battle)
        .filter(
            targeting.damage(self, (restriction) => restriction === invisibleRestriction)(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(inRange);
    const power = resolveAttack(battle, self);

    for (const candidate of topK(candidates, skill.targets, hatred(battle))) {
        const target = ref(candidate);
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const request = damage.createRequest({
            ...hit,
            target,
            applyWay: "MELEE",
            parameters: { type: "PHYSICAL", attack: { power, multiplier: skill.scale } },
        });
        const prepared = damage.output(damage.formula(battle, request, hit.source));
        battle = prepared.state;

        if (prepared.value !== undefined && canReceiveHp(battle, target)) {
            battle = applyColdForEnemy(battle, target, ref(self), skill.coldTicks);
            battle = effects.install(battle, target, invisibleImmunity, {
                source: ref(self),
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: effects.duration(skill.coldTicks),
            }).state;
        }

        battle = damage.apply({ ...prepared, state: battle }).state;
    }

    return battle;
}

function deploymentSlashes(
    skill: Skill,
    count: number,
): effects.Definition<{ next: number; remaining: number }, Host> {
    return {
        id,
        group: null,
        initialize: (battle) => ({ next: battle.tick + 33, remaining: count }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const host = self.ref.host.get(battle)!;
            const remaining = self.state.remaining - 1;
            battle = effects.setState(battle, ref(self), { next: self.state.next + 15, remaining });
            battle = slash(battle, host, skill, deploymentRange(host, skill), {
                source: null,
                attackHit: null,
            });

            return remaining === 0 && ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? effects.remove(battle, ref(self), "DEPLETED")
                : battle;
        },
    };
}

function slashOnDeploy(id: string, skill: Skill, count: number): cards.UnitInitHook {
    const definition = deploymentSlashes(skill, count);

    return {
        id,
        priority: 0,
        invoke(battle, unit) {
            if (hasSide(unit) && hasDirection(unit) && hasOffense(unit)) {
                battle = effects.install(battle, ref(unit), definition, {
                    source: null,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    };
}

function pendingSlashes(skill: Skill): effects.StackDefinition<object, cards.Card> {
    function transfer(battle: BattleState, self: effects.StackEffect<object, cards.Card>) {
        const card = self.ref.host;
        const key = `@effect/${self.id}/entry-slash`;
        const hook = slashOnDeploy(key, skill, self.stackCount);
        battle = cards.setHook(battle, card, cards.unitInitHooks, hook);

        return cards.setHook(battle, card, cards.beforeDeploy, {
            id: key,
            priority: 0,
            invoke: (battle, _request, input) => ({
                state: effects.remove(battle, ref(self), "DEPLOYED"),
                value: input,
            }),
        });
    }

    return {
        id,
        group: {
            type: "STACK",
            merge: (current) => current + 1,
            id,
            maxCount: skill.layers,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: transfer,
        onStackChange: transfer,
        onDisable(battle, self) {
            const key = `@effect/${self.id}/entry-slash`;
            battle = cards.removeHook(battle, self.ref.host, cards.unitInitHooks, key);

            return cards.removeHook(battle, self.ref.host, cards.beforeDeploy, key);
        },
    };
}

export function createS2(skill: Skill, normal: string) {
    const pending = pendingSlashes(skill);
    const cast = createRelease<object, skills.ActivationRef, SilverAsh>({
        id: "silverash-the-reignfrost/s2",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle, host) => ({
            state: battle,
            value: {
                hitType: "PHYSICAL",
                data: skills.ref(host.get(battle)!.skill.activation!),
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 42,
                    minScale: 0,
                    maxScale: 1,
                    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
                },
            },
        }),
        output(battle, host, self) {
            const active = self.state.round.data;
            if (active.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const source = host.get(battle)!;

            if (!hasDirection(source)) {
                return battle;
            }

            const range = fromTiles(skill.range, source.occupancy.direction);

            return slash(battle, source, skill, targeting.inRange(source.position, range), {
                source: host,
                attackHit: roundHit(self.state.round),
            });
        },
        onEnd: (battle, _host, self, _action, end) =>
            paid.endActivation(battle, self.state.round.data, end),
    });
    const definition: skills.Definition<object, object, SilverAsh> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                const active = skills.ref(self);
                battle = actions.cancelForUnit(battle, host, "CAST");
                battle = paid.start(battle, host, active, cast, "CAST_FAILED");

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const anchor = findEye(battle, host);
                if (!anchor) {
                    return battle;
                }

                const eye = cards.ref(anchor);
                const target = neighbor(battle, eye);
                if (target) {
                    battle = sort(
                        changePrice(battle, eye, cards.ref(target), { discount: skill.discount }),
                        anchor.deployment,
                    );
                }
                for (const card of left(battle, eye)) {
                    battle = effects.install(battle, cards.ref(card), pending, {
                        stackCount: 1,
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;

                    if (active.get(battle)?.lifecycle !== "ACTIVE") {
                        return battle;
                    }
                }

                return battle;
            },
            onEnd(battle, host, self) {
                battle = paid.cancel(
                    battle,
                    host,
                    skills.ref(self),
                    cast,
                    (state) => state.round.data,
                    "CAST_ENDED",
                );

                const source = host.get(battle);

                return source?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(source.action.actions.get(normal)!))
                    : battle;
            },
        },
    };

    return { skill: definition, actions: [cast] };
}

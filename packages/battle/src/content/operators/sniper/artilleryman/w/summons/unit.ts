import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { targetKilled } from "../../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import {
    Tile,
    type TilePosition,
    type WorldPosition,
} from "../../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import {
    resolveAttack,
    type Offense,
} from "../../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import * as capabilities from "../../../../../common/capabilities.js";
import { inheritOwnership } from "../../../../common/summon-owner.js";
import { blockedAttack } from "../../module.js";
import { stunTarget } from "../attack.js";
import type { W } from "../unit.js";
import { tokenId, type Parameters } from "./parameters.js";

type Mine = units.Unit & Sided & Offense & ActionCapability<Mine> & skills.SkillCapability<Mine>;

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly multiplier: number;
}

export function inBlast(position: WorldPosition) {
    return targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.35 }]);
}

function targets(battle: BattleState, mine: Mine) {
    return units
        .all(battle)
        .filter(targeting.damage(mine)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(inBlast(mine.position));
}

function detonation(owner: Ref<W>, { scale, stunTicks }: Parameters) {
    const delay = secondsToTicks(1.5);

    return createRelease<object, Cast, Mine>({
        id: "w/mine-explosion",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const mine = host.get(state)!;
            const active = mine.skill.activation;
            const source = owner.get(state);
            if (active?.lifecycle !== "ACTIVE" || source?.lifecycle !== "ACTIVE") {
                return { state, value: null };
            }

            const attack = resolveAttack(state, mine);
            const multiplier =
                attack === 0 ? scale : (scale * resolveAttack(state, source)) / attack;

            return {
                state,
                value: {
                    timing: {
                        type: "FIXED",
                        durationTicks: delay,
                        triggers: [{ type: "RELEASE", offsetTicks: delay }],
                    },
                    hitType: "PHYSICAL",
                    data: { activation: ref(active), multiplier },
                },
            };
        },
        output(battle, host, self) {
            const attackHit = roundHit(self.state.round);
            const { multiplier } = self.state.round.data;
            const recipients = targets(battle, host.get(battle)!).map(ref).toArray();

            for (const target of recipients) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = stunTarget(battle, host, target, stunTicks);
                const mine = host.get(battle);
                if (mine?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, mine), multiplier },
                    },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
}

function create(owner: Ref<W>, parameters: Parameters, born: number) {
    const { id, sp, attributes, groupTags, killSp, lifetime } = parameters;
    const action = detonation(owner, parameters);
    const skill: skills.Definition<object, object, Mine> = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts: (battle, host) =>
                battle.tick >= born + 15 && targets(battle, host.get(battle)!).some(() => true),
            onStart: (battle, host, active) =>
                paidCast.start(battle, host, ref(active), action, "INTERRUPTED"),
            onEnd(battle, host, active, _skill, end) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );

                return end.type === "FINISHED" && host.get(battle)?.lifecycle === "ACTIVE"
                    ? units.remove(battle, host, { reason: "RETREAT" })
                    : battle;
            },
        },
    };
    let hooks = blockedAttack(parameters.blockedScale)
        .set(units.removing, {
            id: "w/unlink-mine",
            priority: 0,
            invoke(state, { unit }) {
                const id = `w/mine/${ref(unit).id}`;

                return {
                    state:
                        owner.get(state)?.lifecycle === "ACTIVE"
                            ? units.update(state, owner, units.removeHook(units.removing, id))
                            : state,
                    value: undefined,
                };
            },
        })
        .set(units.tick, {
            id: "w/mine-expiry",
            priority: 0,
            accepts: (battle) => battle.tick >= born + lifetime,
            invoke: (battle, self) => ({
                state: units.remove(battle, ref(self), { reason: "EXPIRED" }),
                value: undefined,
            }),
        });
    if (killSp > 0) {
        hooks = hooks.set(targetKilled, {
            id: "w/mine-kill",
            priority: 0,
            accepts: (_battle, { unit, killer }) => ref(unit) !== killer,
            invoke: (battle) => ({
                state: skills.modify(battle, owner, killSp, true).state,
                value: undefined,
            }),
        });
    }

    return {
        id: tokenId,
        ownership: {},
        side: { value: "ALLY" },
        profession: { base: "TOKEN", sub: null, extra: [] },
        tags: { groups: groupTags, filters: [] },
        targetable: capabilities.targetable("DEVICE", "CREATION_ORDER", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        occupancy: { slot: "OCCUPANT" },
        deployable: {
            placement: "ALL",
            refund: null,
            placementRestrictions: [],
            retreatRestrictions: [],
        },
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        action: {
            engagementAttack: null,
            ...capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [action],
            select: (state: BattleState) => ({ state, value: [] }),
        },
        skill: { definition: skill },
        hooks,
    } as const;
}

export function place(
    battle: BattleState,
    owner: Ref<W>,
    tile: TilePosition,
    parameters: Parameters,
) {
    const mine = units.initialize(battle, {
        definition: create(owner, parameters, battle.tick),
        position: Tile.center(tile),
        initial: { occupancy: { tile, direction: null } },
        hooks: Hooks.empty(),
    });
    const token = ref(mine.value);
    const id = `w/mine/${token.id}`;
    battle = units.update(
        mine.state,
        owner,
        units.setHook(units.removing, {
            id,
            priority: 0,
            invoke: (state) => ({
                state: units.remove(state, token, { reason: "RETREAT" }),
                value: undefined,
            }),
        }),
    );

    return units.add(battle, inheritOwnership(mine.value, owner.get(battle)));
}

import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { setSpeedContribution } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    removeHook,
    removing,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { melee } from "../../../../common/targeting.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lee } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = Unit & Vitality & targetable.Targetable;

interface Paper {
    readonly start: number;
    readonly count: number;
}

const paperId = "lee/rune-paper";
const checkInterval = secondsToTicks(0.1);

function explode(battle: BattleState, host: Ref<Lee>, target: Target, multiplier: number) {
    const source = host.get(battle)!;
    const power = resolveAttack(battle, source);
    const victims = all(battle)
        .filter(
            targeting.damage(
                source,
                (restriction) => restriction === camouflageRestriction,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(target.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1 }]))
        .map(ref)
        .toArray();

    for (const victim of victims) {
        if (!canReceiveHp(battle, victim)) {
            continue;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: host.get(battle) === undefined ? null : host,
                killer: host,
                target: victim,
                attackHit: null,
                applyWay: "RANGED",
                parameters: { type: "ARTS", attack: { power, multiplier } },
            }),
        ).state;
    }

    return battle;
}

function paper(host: Ref<Lee>, skill: Skill): effects.Definition<Paper, Target> {
    return {
        id: paperId,
        group: null,
        initialize: (battle) => ({ start: battle.tick, count: 0 }),
        onInstall(battle, self) {
            const mark = ref(self);
            const marked: Ref<Unit> = self.ref.host;

            return update(
                battle,
                host,
                setHook(removing, {
                    id: `@effect/${self.id}/paper`,
                    priority: 2000,
                    invoke(current, { reason }) {
                        const blocked = host
                            .get(current)!
                            .blocker.relations.some((pair) => pair.blocked === marked);

                        return {
                            state: effects.remove(
                                current,
                                mark,
                                reason === "DEATH" || blocked ? "DETONATE" : "DISCARD",
                            ),
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onEnable(battle, self) {
            const id = `@effect/${self.id}/paper`;
            const mark = ref(self);

            return update(
                battle,
                self.ref.host,
                compose(
                    targetable.setTauntContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: skill.taunt })],
                    }),
                    setHook(receiving, {
                        id,
                        priority: 0,
                        accepts: (_current, context) =>
                            context.type === "DAMAGE" && context.request.nature !== "LOSS",
                        invoke(current, _context, pending) {
                            const { state } = mark.get(current)!;
                            if (state.count < skill.limit) {
                                current = effects.setState(current, mark, {
                                    ...state,
                                    count: state.count + 1,
                                });
                            }

                            return { state: current, value: pending };
                        },
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/paper`;

            return update(
                battle,
                self.ref.host,
                compose(targetable.removeTauntContribution(id), removeHook(receiving, id)),
            );
        },
        onTick: (battle, self) =>
            self.state.count === skill.limit &&
            (battle.tick - self.state.start) % checkInterval === 0
                ? effects.remove(battle, ref(self), "FULL")
                : battle,
        onEnd(battle, self, reason) {
            battle = update(battle, host, removeHook(removing, `@effect/${self.id}/paper`));

            return reason === "DISCARD"
                ? battle
                : explode(
                      battle,
                      host,
                      self.ref.host.get(battle)!,
                      skill.scale + skill.factor * self.state.count,
                  );
        },
    };
}

function select(battle: BattleState, self: Lee) {
    return melee(battle, self, resolveRange(self), 1)[0];
}

export function createS2(skill: Skill) {
    const { id, cost, sp } = skill;
    const normal = createNormal();
    const begin = startup.create("lee/s2-begin", 10);
    const definition: Definition<object, object, Lee> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                setSpeedContribution({
                    id,
                    group: null,
                    value: [modifier({ addition: skill.speed })],
                }),
            ),
        activation: {
            trigger: "MANUAL",
            startup: begin.id,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => select(battle, host.get(battle)!) !== undefined,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(battle, host, self) {
                const active = ref(self);

                for (const old of effects
                    .all(battle)
                    .filter(
                        (entry) => entry.definition.id === paperId && entry.lifecycle !== "ENDING",
                    )) {
                    battle = effects.remove(battle, ref(old), "RECAST");

                    if (active.get(battle)?.lifecycle !== "ACTIVE") {
                        return battle;
                    }
                }

                return battle;
            },
            // During startup teardown the old paper's onEnd is queued ahead of this activation's.
            onEnd(battle, host, _self, _skill, end) {
                const source = host.get(battle);
                if (end.type !== "FINISHED" || source?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const target = select(battle, source);
                if (target === undefined) {
                    return battle;
                }

                return effects.install(battle, target, paper(host, skill), {
                    source: host,
                    scopes: [host],
                    expiration: effects.duration(skill.durationTicks),
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, begin],
            select: (battle: BattleState) => ({ state: battle, value: [normal.id] }),
        },
    };
}

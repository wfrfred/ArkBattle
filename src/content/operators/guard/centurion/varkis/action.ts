import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { isAlive, resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import {
    createWithState,
    faceTarget,
    type StatefulDefinition,
} from "../../../../common/actions/attack.js";
import { sample, type AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { normalAttack } from "../../../../common/output.js";
import { selectTargets } from "../action.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";

const normalTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 36,
    releaseTicks: 17,
    minScale: 0.1,
    maxScale: 1,
};
const s1Timing: AttackSpeedTiming = { ...normalTiming, releaseTicks: 14 };

interface Swing {
    readonly type: "STARTING" | "NORMAL" | "S1" | "S2";
    readonly activation: skills.ActivationRef | null;
    readonly hit: number;
}

export function createAttack({ skill }: Parameters) {
    const base: StatefulDefinition<object, Swing, Varkis> = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: normalTiming,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare: (battle) => ({
            state: battle,
            value: { type: "STARTING", activation: null, hit: 0 },
        }),
        select(battle, host) {
            return {
                state: battle,
                value: selectTargets(battle, host.get(battle)!),
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            if (!isAlive(source)) {
                return battle;
            }

            const scale = self.state.data.type === "NORMAL" ? 1 : skill.attackScale;

            for (const target of self.state.targets) {
                if (
                    ref(self).get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = normalAttack(battle, host, target, "MELEE", "PHYSICAL", scale).state;
            }

            return battle;
        },
    };
    if (skill.type === "S1") {
        return createWithState({
            ...base,
            bind(battle, host, swing) {
                const unit = host.get(battle)!;
                const activated = skills.activate(battle, ref(unit.skill), null);
                battle = activated.state;
                const current = host.get(battle);
                const self = ref(swing).get(battle);
                if (current?.lifecycle !== "ACTIVE" || self?.lifecycle !== "ACTIVE") {
                    return activated.value === null
                        ? battle
                        : skills.finish(battle, activated.value);
                }

                let targets = self.state.targets;
                if (activated.value !== null) {
                    const selected = selectTargets(battle, current, hatred(battle));
                    const [first, ...rest] = selected;
                    if (first !== undefined) {
                        targets = [first, ...rest];
                    }
                }

                return actions.setExecutionState(battle, ref(self), {
                    ...self.state,
                    targets,
                    timing:
                        activated.value === null
                            ? self.state.timing
                            : sample(
                                  s1Timing,
                                  actions.resolveAttackPeriod(current),
                                  self.startedAtTick,
                              ),
                    data: {
                        type: activated.value === null ? "NORMAL" : "S1",
                        activation: activated.value,
                        hit: 0,
                    },
                });
            },
            afterOutput(battle, _host, self) {
                const data = self.state.data;
                if (data.type !== "S1" || data.hit === 2) {
                    return battle;
                }

                const timing = self.state.timing;

                return actions.setExecutionState(battle, ref(self), {
                    ...self.state,
                    released: false,
                    timing: {
                        ...timing,
                        releaseAtTick:
                            self.startedAtTick + (timing.durationTicks * (15 + data.hit)) / 36,
                    },
                    data: { ...data, hit: data.hit + 1 },
                });
            },
            onEnd: (battle, _host, self) =>
                self.state.data.activation === null
                    ? battle
                    : skills.finish(battle, self.state.data.activation),
        });
    }

    return createWithState({
        ...base,
        select(battle, host) {
            const unit = host.get(battle)!;
            const begin = unit.skill.activation?.startedAtTick;

            return {
                state: battle,
                value:
                    begin !== undefined && battle.tick < begin + 10
                        ? []
                        : selectTargets(battle, unit),
            };
        },
        onStart(battle, host, self) {
            const unit = host.get(battle)!;
            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                data: {
                    type: unit.skill.activation === null ? "NORMAL" : "S2",
                    activation: null,
                    hit: 0,
                },
            });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self, action) {
            if (self.state.data.type === "S2") {
                const source = host.get(battle)!;
                if (!isAlive(source)) {
                    return battle;
                }

                const request: healing.Request = {
                    source: host,
                    target: host,
                    parameters: {
                        power:
                            resolveMaxHp(source.definition.vitality, source.vitality) *
                            skill.healingRatio,
                        multiplier: 1,
                    },
                };
                battle = healing.applyHealing(
                    request,
                    healing.calculateHealing(battle, request, null),
                    null,
                ).state;
                const current = ref(self).get(battle);
                if (current?.lifecycle !== "ACTIVE" || host.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
            }

            return base.output(battle, host, self, action);
        },
    });
}

export function accepts(
    battle: BattleState,
    host: Ref<Varkis>,
    attack: ReturnType<typeof createAttack>,
) {
    return host.get(battle)!.action.actions.get(attack)!.execution?.state.data.type === "STARTING";
}

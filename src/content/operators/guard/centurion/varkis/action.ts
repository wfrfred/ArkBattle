import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { isAlive, resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { createPrepared, faceTarget, type State } from "../../../../common/actions/attack.js";
import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { hatred } from "../../../../common/targeting.js";
import { normalAttack } from "../../../../common/output.js";
import { hasNormalMeleeTarget } from "../../../common/targeting.js";
import { selectTargets } from "../action.js";
import type { Parameters } from "./parameters.js";
import { createSkill } from "./skill.js";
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

interface MultiHit {
    readonly hit: number;
}

function strikeTargets(
    battle: BattleState,
    host: Ref<Varkis>,
    self: actions.Execution<State>,
    scale: number,
) {
    const source = host.get(battle)!;
    if (!isAlive(source)) {
        return battle;
    }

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
}

export function createAttack({ skill }: Parameters) {
    const slot = {
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" as const },
        applyWay: "MELEE" as const,
        initialize: (battle: BattleState) => ({ state: battle, value: {} }),
    };

    if (skill.type === "S1") {
        return replacement.create<object, MultiHit, Varkis>({
            ...slot,
            skill,
            normal: {
                prepare(battle, host) {
                    return {
                        state: battle,
                        value: {
                            targets: selectTargets(battle, host.get(battle)!),
                            timing: normalTiming,
                            data: { hit: 0 },
                        },
                    };
                },
                onStart: faceTarget,
                output: (battle, host, self) => strikeTargets(battle, host, self, 1),
            },
            enhanced: {
                hasTarget: (battle, unit) => hasNormalMeleeTarget(battle, unit, unit.range.tiles),
                prepare(battle, host) {
                    return {
                        state: battle,
                        value: {
                            targets: selectTargets(battle, host.get(battle)!, hatred(battle)),
                            timing: s1Timing,
                            data: { hit: 0 },
                        },
                    };
                },
                onStart: faceTarget,
                output: (battle, host, self) =>
                    strikeTargets(battle, host, self, skill.attackScale),
                afterOutput(battle, _host, self) {
                    const data = self.state.data;
                    if (data.hit === 2) {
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
            },
        });
    }

    const action = createPrepared<object, { readonly skillActive: boolean }, Varkis>({
        ...slot,
        onStart: faceTarget,
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const begin = unit.skill.activation?.startedAtTick;
            if (begin !== undefined && battle.tick < begin + 10) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: selectTargets(battle, unit),
                    timing: normalTiming,
                    data: { skillActive: begin !== undefined },
                },
            };
        },
        output(battle, host, self) {
            const active = self.state.data.skillActive;
            if (active) {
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

            return strikeTargets(battle, host, self, active ? skill.attackScale : 1);
        },
    });

    return { action, skill: createSkill(skill, action) };
}

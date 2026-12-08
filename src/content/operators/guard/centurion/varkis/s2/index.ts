import type { Definition as ActionDefinition } from "../../../../../../core/unit/capability/action/index.js";
import type * as skills from "../../../../../../core/unit/capability/skill/index.js";
import type { Parameters } from "../parameters.js";
import type { Varkis } from "../unit.js";
import * as healing from "../../../../../../core/battle/resource/hp/healing/index.js";
import { isAlive, resolveMaxHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../../core/unit/index.js";
import { createPrepared, faceTarget, resetAttack } from "../../../../../common/actions/attack.js";
import { selectTargets } from "../../action.js";
import { normalTiming, slot, strikeTargets } from "../attack.js";
import { createHooks } from "./shield.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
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
            const active = self.state.round.data.skillActive;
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

    return { action, skill: createSkill(skill, action), hooks: createHooks(skill) };
}

function createSkill(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    attack: Pick<ActionDefinition, "id">,
): skills.Definition<object, object, Varkis> {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onEnd: (battle, host) => resetAttack(battle, host, attack),
        },
    };
}

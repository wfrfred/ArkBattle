import { create as modifier } from "../../../../../core/common/modifier.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { studentAura, triggerStudents } from "./talent.js";
import type { Leto } from "./unit.js";
import type { createAttack } from "./action.js";

function resetAttack(
    battle: BattleState,
    host: Ref<Leto>,
    attack: ReturnType<typeof createAttack>,
) {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const current = host.get(battle);

    return current?.lifecycle === "ACTIVE"
        ? actions.clearCooldown(battle, ref(current.action.actions.get(attack)!))
        : battle;
}

export function createSkill(
    parameters: Parameters,
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Leto> {
    const { skill, talentSpeed } = parameters;
    const aura = talentSpeed === 0 ? null : studentAura(talentSpeed);

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: skill.trigger,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, activation) {
                const contribution = offense.setAttackContribution({
                    id: skill.id,
                    group: null,
                    value: [modifier({ multiplier: skill.attack })],
                });
                battle = update(
                    battle,
                    host,
                    skill.type === "S1"
                        ? compose(
                              contribution,
                              actions.setSpeedContribution({
                                  id: skill.id,
                                  group: null,
                                  value: [modifier({ addition: skill.speed })],
                              }),
                          )
                        : contribution,
                );

                if (skill.type === "S2") {
                    battle = resetAttack(battle, host, attack);
                }
                if (aura !== null) {
                    battle = install(battle, host, aura, {
                        source: host,
                        scopes: [ref(activation)],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                    }).state;
                }

                return skill.type === "S2" ? triggerStudents(battle) : battle;
            },
            onEnd(battle, host) {
                const contribution = offense.removeAttackContribution(skill.id);

                battle = update(
                    battle,
                    host,
                    skill.type === "S1"
                        ? compose(contribution, actions.removeSpeedContribution(skill.id))
                        : contribution,
                );

                return skill.type === "S2" ? resetAttack(battle, host, attack) : battle;
            },
        },
    };
}

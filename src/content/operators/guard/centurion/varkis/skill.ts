import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";
import type { createAttack } from "./action.js";

function resetAttack(
    battle: BattleState,
    host: Ref<Varkis>,
    attack: ReturnType<typeof createAttack>,
) {
    battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");
    const current = host.get(battle);

    return current?.lifecycle === "ACTIVE"
        ? actions.clearCooldown(battle, ref(current.action.actions.get(attack)!))
        : battle;
}

export function createSkill(
    skill: Parameters["skill"],
    attack: ReturnType<typeof createAttack>,
): skills.Definition<object, object, Varkis> {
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
                duration:
                    skill.type === "S1"
                        ? { type: "INFINITE" }
                        : { type: "TIME", durationTicks: skill.durationTicks },
            }),
            ...(skill.type === "S1"
                ? {
                      accepts: (battle, host) =>
                          host.get(battle)?.action.actions.get(attack)?.execution?.state.data
                              .type === "STARTING",
                  }
                : {
                      onStart: (battle, host) => resetAttack(battle, host, attack),
                      onEnd: (battle, host) => resetAttack(battle, host, attack),
                  }),
        },
    };
}

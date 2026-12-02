import type { Definition as ActionDefinition } from "../../../../../core/unit/capability/action/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import type { Parameters } from "./parameters.js";
import type { Varkis } from "./unit.js";

export function createSkill(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    attack: Pick<ActionDefinition, "id">,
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
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onEnd: (battle, host) => resetAttack(battle, host, attack),
        },
    };
}

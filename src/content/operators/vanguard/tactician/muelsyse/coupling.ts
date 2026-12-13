import { dp } from "../../../../../core/battle/deployment/index.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import type { createRangedAttack } from "./attack.js";
import type { Skill } from "./parameters.js";
import type { createSupport } from "./support.js";
import type { Muelsyse } from "./unit.js";

export function immediate(
    skill: Exclude<Skill, { type: "S1" }>,
    attack: ReturnType<typeof createRangedAttack>,
    support: ReturnType<typeof createSupport>,
) {
    const opening = startup.create("muelsyse/opening", 5);
    const definition: Definition<object, object, Muelsyse> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host, self) =>
                support.start(dp.modify(battle, skill.dp), host, ref(self)),
            onEnd: support.end,
        },
    };

    return { attack, support, definition, openings: [opening] };
}

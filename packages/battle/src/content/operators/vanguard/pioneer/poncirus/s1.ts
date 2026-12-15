import { dp } from "../../../../../core/battle/deployment/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import type { Parameters } from "./parameters.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart: (battle) => dp.modify(battle, skill.dp),
        },
    } satisfies Definition;
}

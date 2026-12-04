import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { skillBonus } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Mousse } from "./unit.js";

export function createSkill(skill: Parameters["skill"]): SkillDefinition<object, object, Mousse> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    if (skill.type === "S1") {
        return { ...base, activation: null };
    }

    const bonus = skillBonus(skill);

    return {
        ...base,
        activation: {
            trigger: "MANUAL",
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (state, host, self) =>
                install(state, host, bonus, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        },
    };
}

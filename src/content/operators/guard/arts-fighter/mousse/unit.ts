import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type {
    Definition as SkillDefinition,
    SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { create as attack } from "./action.js";
import { freeAttackSpeed, skillBonus } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mousse = Operator & ActionCapability<Mousse> & SkillCapability<Mousse>;

function createSkill(skill: Parameters["skill"]): SkillDefinition<object, object, Mousse> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    if (skill.type === "SCRATCH") {
        return { ...base, activation: null };
    }

    const bonus = skillBonus(skill);

    return {
        ...base,
        activation: {
            trigger: skill.trigger,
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
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        },
    };
}

export function create(parameters: Parameters): Mousse["definition"] {
    const { attributes, skill, freeAttackSpeed: speed } = parameters;

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "ARTS_FIGHTER" }, parameters),
        hooks: freeAttackSpeed(speed),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [attack(parameters)],
        },
        skill: { definition: createSkill(skill) },
    } satisfies Mousse["definition"];
}

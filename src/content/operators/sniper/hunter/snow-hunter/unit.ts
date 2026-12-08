import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { slot, type Round } from "../attack.js";
import { createMagazine } from "../magazine.js";
import { normal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";

export type SnowHunter = Operator & ActionCapability<SnowHunter> & SkillCapability<SnowHunter>;

function combat(parameters: Parameters): Pick<SnowHunter["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const magazine = createMagazine<SnowHunter>(parameters.magazine);

    if (skill.type === "S1") {
        const program = createS1(skill, parameters.magazine.scale, magazine);

        return {
            action: {
                engagementAttack: null,
                ...period,
                definitions: [program.action, magazine.reload],
                select: magazine.select(program.action),
            },
            skill: { definition: program.skill },
        };
    }

    const attack = createPrepared<object, Round, SnowHunter>({
        ...slot,
        ...normal(magazine, parameters.magazine.scale),
    });
    const program = createS2(skill, parameters.magazine.scale, magazine);

    return {
        action: {
            engagementAttack: null,
            ...period,
            definitions: [attack, magazine.reload, program.action],
            select: magazine.select(attack),
        },
        skill: { definition: program.skill },
    };
}

export function create(parameters: Parameters): SnowHunter["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "HUNTER" }, parameters, "RANGED"),
        ...combat(parameters),
        hooks: hooks(parameters.talent),
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: "RANGED" });
}

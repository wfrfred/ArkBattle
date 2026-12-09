import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as gate from "../gate.js";
import { closeRangeAttack } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { hooks } from "./talent.js";

export type Brigid = Operator & ActionCapability<Brigid> & SkillCapability<Brigid>;

function combat(parameters: Parameters): Pick<Brigid["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const program = createS1(skill);

        return {
            action: { engagementAttack: null, ...period, definitions: [program.action] },
            skill: { definition: program.skill },
        };
    }

    const program = createS2(skill);

    return {
        action: { engagementAttack: null, ...period, ...program.action },
        skill: { definition: program.skill },
    };
}

export function create(parameters: Parameters): Brigid["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "LOOPSHOOTER" }, parameters),
        ...combat(parameters),
        hooks: gate
            .hooks()
            .merge(hooks(parameters.talent))
            .merge(closeRangeAttack(parameters.closeRange)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

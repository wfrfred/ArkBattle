import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import * as talent from "./talent.js";

export type WildMane = Operator & Shifter & ActionCapability<WildMane> & SkillCapability<WildMane>;

function combat(parameters: Parameters): Pick<WildMane["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const actionBase = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        return {
            action: { engagementAttack: null, ...actionBase, definitions: [normal] },
            skill: { definition: createS1(skill) },
        };
    }

    const special = createS2(skill, normal);

    return {
        action: {
            engagementAttack: null,
            ...actionBase,
            definitions: [normal, special.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? special.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: special.skill },
    };
}

export function create(parameters: Parameters): WildMane["definition"] {
    const { refundLimit, killDp } = parameters;

    return {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "CHARGER" }, parameters),
        deployable: trait.deployable(parameters.position, refundLimit),
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        ...combat(parameters),
        hooks: trait.hooks(killDp).merge(talent.hooks(parameters.talent)),
    } satisfies WildMane["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

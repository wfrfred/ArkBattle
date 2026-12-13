import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { firstDeployment } from "../module.js";
import { createNormal } from "./attack.js";
import * as opening from "./opening.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as pioneer from "./pioneer.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";

export type SilverAsh = Operator & ActionCapability<SilverAsh> & SkillCapability<SilverAsh>;

function selectSkill(skill: Parameters["skill"], normal: string) {
    switch (skill.type) {
        case "S1":
            return createS1(skill);

        case "S2":
            return createS2(skill, normal);

        case "S3":
            return createS3(skill, normal);
    }
}

export function create(parameters: Parameters): SilverAsh["definition"] {
    const { attributes, skill } = parameters;
    const normal = createNormal();
    const selected = selectSkill(skill, normal.attack.id);
    const combat = "combat" in selected ? selected.combat : null;

    return {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "STRATEGIST" }, parameters),
        hooks: firstDeployment(parameters.firstDiscount)
            .merge(opening.hooks(parameters))
            .merge(pioneer.hooks(parameters.pioneer)),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [normal.attack, ...selected.actions],
            select(battle, self) {
                if (combat !== null && self.skill.activation?.lifecycle === "ACTIVE") {
                    return { state: battle, value: [combat.id] };
                }

                return normal.select(battle, self);
            },
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

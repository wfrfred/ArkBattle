import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { modePair } from "../charge.js";
import { combat } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Viy = Operator & ActionCapability<Viy> & SkillCapability<Viy>;

export function create(parameters: Parameters): Viy["definition"] {
    const { attributes, skill } = parameters;
    const program = combat(parameters);
    const opening = startup.create("viy/startup", 5);

    function selectSkill() {
        switch (skill.type) {
            case "S1":
                return createS1(skill, program, opening.id);

            case "S2":
                return createS2(skill, program, opening.id);

            case "S3":
                return createS3(skill, program, opening.id);
        }
    }

    const { attack, charge, normal, definition } = selectSkill();

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "MYSTIC_CASTER" }, parameters),
        hooks: Hooks.empty(),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, charge, opening, attack],
            select: modePair(normal.id, attack.id, charge.id),
        },
        skill: {
            definition: {
                ...definition,
                onEnter: (battle, host) => program.refresh(battle, host, 0),
            },
        },
    } satisfies Viy["definition"];
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

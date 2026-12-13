import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { modePair } from "../charge.js";
import { createNormal, storage } from "./attack.js";
import { inspection, necrosis } from "./module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Ebenholz = Operator & ActionCapability<Ebenholz> & SkillCapability<Ebenholz>;

export function create(parameters: Parameters): Ebenholz["definition"] {
    const { attributes, skill } = parameters;
    const charge = storage(parameters);
    const normal = createNormal(parameters, charge);

    function selectSkill() {
        if (skill.type === "S2") {
            return createS2(skill, charge);
        }

        const mode =
            skill.type === "S1"
                ? createS1(parameters, skill, charge)
                : createS3(parameters, skill, charge);

        return { ...mode, select: modePair(normal.id, mode.active, charge.id) };
    }

    const selected = selectSkill();

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "MYSTIC_CASTER" }, parameters),
        hooks: necrosis(parameters.necrosis),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, charge, ...selected.definitions],
            select: selected.select,
        },
        skill: {
            definition: {
                id: skill.id,
                sp: skill.sp,
                ...inspection(parameters.speed, charge),
                activation: selected.activation,
            },
        },
    } satisfies Ebenholz["definition"];
}
export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

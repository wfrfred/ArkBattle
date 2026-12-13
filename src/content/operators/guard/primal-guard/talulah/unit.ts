import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { fireField } from "./field.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { createTalent } from "./talent.js";

export type Talulah = Operator & ActionCapability<Talulah> & SkillCapability<Talulah>;

function selectSkill(skill: Parameters["skill"]) {
    switch (skill.type) {
        case "S1":
            return createS1(skill);

        case "S2":
            return createS2(skill);

        case "S3":
            return { skill: createS3(skill) };
    }
}

export function create(parameters: Parameters): Talulah["definition"] {
    const { attributes, skill } = parameters;
    const talent = createTalent(parameters);
    const selected = selectSkill(skill);
    const normal = createNormal(talent.completed, "buffed" in selected ? selected.buffed : null);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "PRIMAL_GUARD" }, parameters),
        hooks: talent.hooks.merge(fireField(parameters.field)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: "cast" in selected ? [normal, selected.cast] : [normal],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

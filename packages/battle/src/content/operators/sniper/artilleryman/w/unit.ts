import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedAttack, fixedDefensePenetration } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { ambush, stunnedDamage, growth } from "./talent.js";

export type W = Operator & ActionCapability<W> & SkillCapability<W>;

function selected({ skill, killSp, blockedScale }: Parameters) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, killSp);

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill, blockedScale, killSp);
    }
}
export function create(parameters: Parameters): W["definition"] {
    const normal = createNormal(parameters.killSp);
    const cast = selected(parameters);
    const { attributes } = parameters;

    return {
        ...baseUnit(operatorId, { base: "SNIPER", sub: "ARTILLERYMAN" }, parameters),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal, cast.action],
            select: (state, self) => ({
                state,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: cast.skill },
        hooks: blockedAttack(parameters.blockedScale)
            .merge(fixedDefensePenetration(parameters.penetration))
            .merge(ambush(parameters.ambush))
            .merge(stunnedDamage(parameters.stunScale))
            .merge(growth(parameters.growth)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

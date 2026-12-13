import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { burstDamage, burstSpRecovery } from "../module.js";
import { createNormal } from "./attack.js";
import { key } from "./key.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { lostSoul } from "./soul.js";

export type Nymph = Operator & ActionCapability<Nymph> & SkillCapability<Nymph>;

function selectSkill({ skill, soul }: Parameters, normal: ReturnType<typeof createNormal>) {
    switch (skill.type) {
        case "S1":
            return createS1(skill, normal);

        case "S2":
            return createS2(skill, normal, soul);

        case "S3":
            return createS3(skill, normal);
    }
}

export function create(parameters: Parameters): Nymph["definition"] {
    const { attributes, skill, soul } = parameters;
    const normal = createNormal();
    const selected = selectSkill(parameters, normal);
    const active = skill.type === "S2" ? [] : [selected.action.id];

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PRIMAL_CASTER" }, parameters),
        hooks: burstDamage(parameters.burstScale)
            .merge(burstSpRecovery(parameters.spRecovery))
            .merge(lostSoul(soul))
            .merge(key(parameters.key)),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [
                normal,
                selected.action,
                ...("opening" in selected ? [selected.opening] : []),
            ],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation?.lifecycle === "ACTIVE" ? active : [normal.id],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { artsDamage } from "../module.js";
import { contactSpeed, type RefreshContacts } from "./module.js";
import { normalBehavior } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { fallingBlossoms, gapDamage } from "./talent.js";

export type Qiubai = Operator & ActionCapability<Qiubai> & SkillCapability<Qiubai>;

function combat(
    { attributes, skill, rangedScale }: Parameters,
    refresh: RefreshContacts,
): Pick<Qiubai["definition"], "action" | "skill"> {
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill, rangedScale);

        return {
            action: { ...period, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createPrepared(normalBehavior(rangedScale));
    if (skill.type === "S2") {
        const selected = createS2(skill, refresh);

        return {
            action: {
                ...period,
                definitions: [normal, selected.opening],
                select: (battle) => ({ state: battle, value: [normal.id] }),
            },
            skill: { definition: selected.skill },
        };
    }

    const selected = createS3(skill, refresh);

    return {
        action: {
            ...period,
            definitions: [normal, selected.attack],
            select: (battle, self) => ({
                state: battle,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.attack.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Qiubai["definition"] {
    const { skill } = parameters;
    const speed = contactSpeed(parameters.contactSpeed);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "LORD" }, parameters),
        ...combat(parameters, speed.refresh),
        hooks: gapDamage(parameters.gap, skill.type === "S3" ? skill.talentScale : 1)
            .merge(fallingBlossoms(parameters.bind))
            .merge(artsDamage(parameters.artsScale))
            .merge(speed.hooks),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

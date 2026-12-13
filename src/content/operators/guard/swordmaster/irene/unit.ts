import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { moduleHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { airKill, judgment, passive, purification } from "./talent.js";

export type Irene = Operator & ActionCapability<Irene> & SkillCapability<Irene>;

function combat({ attributes, skill }: Parameters): Pick<Irene["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal(14, 17);
    const selected = skill.type === "S2" ? createS2(skill) : createS3(skill);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.cast],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation === null ? [normal.id] : [],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Irene["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "SWORDMASTER" }, parameters),
        ...combat(parameters),
        hooks: moduleHooks(parameters.module)
            .merge(judgment(parameters.fire))
            .merge(airKill(parameters.refund))
            .merge(purification(parameters.sword)),
    };
}

export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, passive(parameters.sword));
}

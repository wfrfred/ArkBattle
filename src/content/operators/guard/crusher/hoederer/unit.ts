import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { moduleHooks } from "../module.js";
import { normalTiming } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2, passive } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { cloak, edge, firstStun } from "./talent.js";

export type Hoederer = Operator & ActionCapability<Hoederer> & SkillCapability<Hoederer>;

function combat({
    skill,
    attributes,
}: Parameters): Pick<Hoederer["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            action: { ...period, engagementAttack: null, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal(normalTiming);
    const mode = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, mode.opening, mode.attack],
            select: mode.select,
        },
        skill: { definition: mode.skill },
    };
}

export function create(parameters: Parameters): Hoederer["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "CRUSHER" }, parameters),
        ...combat(parameters),
        hooks: moduleHooks(parameters.module)
            .merge(edge(parameters.edge))
            .merge(firstStun(parameters.firstStunTicks))
            .merge(cloak(parameters.cloak)),
    };
}

export function createCard(parameters: Parameters) {
    const { skill } = parameters;

    return createWithTalent(parameters, skill.type === "S2" ? passive(skill) : null);
}

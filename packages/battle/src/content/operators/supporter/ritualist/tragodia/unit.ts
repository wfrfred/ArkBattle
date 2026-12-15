import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../attack.js";
import { eliteInjury } from "../module.js";
import { timing } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { attachment, dream } from "./talent.js";
import { cleanup } from "./summons/cage.js";

export type Tragodia = Operator & ActionCapability<Tragodia> & SkillCapability<Tragodia>;

function combat({
    attributes,
    skill,
    pulse,
}: Parameters): Pick<Tragodia["definition"], "action" | "skill"> {
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    if (skill.type === "S1") {
        const selected = createS1(skill, pulse);

        return {
            action: {
                ...period,
                engagementAttack: null,
                definitions: [selected.action],
                select: (state) => ({ state, value: [selected.action.id] }),
            },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal(timing(15), attachment(pulse));
    const selected =
        skill.type === "S2" ? createS2(skill, pulse, normal.id) : createS3(skill, pulse, normal.id);

    return {
        action: {
            ...period,
            engagementAttack: null,
            definitions: [normal, selected.action, ...(selected.opening ? [selected.opening] : [])],
            select: (state, self) => ({
                state,
                value: [
                    self.skill.activation?.lifecycle === "ACTIVE" ? selected.action.id : normal.id,
                ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Tragodia["definition"] {
    const base = eliteInjury(parameters.eliteScale);
    const hooks = parameters.skill.type === "S3" ? base.merge(cleanup) : base;

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "RITUALIST" }, parameters),
        ...combat(parameters),
        hooks: parameters.dream === null ? hooks : hooks.merge(dream(parameters.dream)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

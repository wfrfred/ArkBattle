import { side } from "../../../../../core/unit/capability/classification/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { attackHealing } from "../trait.js";
import { lowHpShelter } from "../module.js";
import { berserkHooks } from "../talent.js";
import { coldBloodHooks } from "./talent.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Utage = Operator & ActionCapability<Utage> & SkillCapability<Utage>;

function combat(parameters: Parameters): Pick<Utage["definition"], "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);
    const normal = createNormal();

    if (skill.type === "S2") {
        const selected = createS2(skill, normal.id);

        return {
            action: {
                engagementAttack: null,
                ...period,
                definitions: [normal, selected.attack],
                select: (battle, self) => ({
                    state: battle,
                    value: [
                        self.skill.activation?.lifecycle === "ACTIVE"
                            ? selected.attack.id
                            : normal.id,
                    ],
                }),
            },
            skill: { definition: selected.skill },
        };
    }

    return {
        action: { engagementAttack: null, ...period, definitions: [normal] },
        skill: { definition: createS1(skill, normal.id) },
    };
}

export function create(parameters: Parameters): Utage["definition"] {
    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "SOLOBLADE" }, parameters),
        hooks: attackHealing(parameters.heal, side("ENEMY"))
            .merge(berserkHooks(parameters.berserk))
            .merge(lowHpShelter(parameters.shelter))
            .merge(coldBloodHooks(parameters.coldBlood)),
        ...combat(parameters),
    } satisfies Utage["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

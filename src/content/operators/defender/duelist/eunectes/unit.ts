import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import * as trait from "../trait.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { bravery, recovery } from "./talent.js";

export type Eunectes = Operator & ActionCapability<Eunectes> & SkillCapability<Eunectes>;

function combat({
    attributes,
    skill,
}: Parameters): Pick<Eunectes["definition"], "action" | "skill"> {
    const normal = createNormal();
    const period = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        return {
            action: { ...period, definitions: [normal] },
            skill: { definition: createS1(skill) },
        };
    }

    const selected = skill.type === "S2" ? createS2(skill, normal.id) : createS3(skill, normal.id);
    const transform = "transform" in selected ? selected.transform : null;

    return {
        action: {
            ...period,
            definitions:
                transform !== null
                    ? [normal, selected.attack, transform]
                    : [normal, selected.attack],
            select(battle, self) {
                if (transform !== null && self.action.actions.get(transform)?.execution) {
                    return { state: battle, value: [] };
                }

                return {
                    state: battle,
                    value: [
                        self.skill.activation?.lifecycle === "ACTIVE"
                            ? selected.attack.id
                            : normal.id,
                    ],
                };
            },
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Eunectes["definition"] {
    return {
        ...baseUnit(operatorId, { base: "DEFENDER", sub: "DUELIST" }, parameters),
        ...combat(parameters),
        hooks: trait
            .hooks(parameters.nonblockingRecovery)
            .merge(trait.blockingBonus(parameters.blockingBonus))
            .merge(bravery(parameters.bravery))
            .merge(recovery(parameters.recovery)),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

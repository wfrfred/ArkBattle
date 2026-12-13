import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as attack from "../../../../common/actions/attack.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { hooks } from "./talent.js";

export type Gnosis = Operator & ActionCapability<Gnosis> & SkillCapability<Gnosis>;

function combat({
    attributes,
    ice,
    skill,
}: Parameters): Pick<Gnosis["definition"], "action" | "skill"> {
    const base = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill, ice);

        return {
            action: {
                ...base,
                definitions: [selected.action],
                select: (state) => ({ state, value: [selected.action.id] }),
            },
            skill: { definition: selected.skill },
        };
    }

    const normal = attack.create<Operator>({ ...createNormal(ice), onStart: attack.faceTarget });
    if (skill.type === "S2") {
        const selected = createS2(skill);

        return {
            action: {
                ...base,
                definitions: [normal, selected.cast],
                select: (state, self) => ({
                    state,
                    value: self.skill.activation === null ? [normal.id] : [],
                }),
            },
            skill: { definition: selected.skill },
        };
    }

    const selected = createS3(skill, ice);

    return {
        action: {
            ...base,
            definitions: [normal, selected.rapid, selected.final],
            select(state, self) {
                if (self.action.actions.get(selected.final)!.execution) {
                    return { state, value: [] };
                }

                return {
                    state,
                    value: [self.skill.activation === null ? normal.id : selected.rapid.id],
                };
            },
        },
        skill: { definition: selected.skill },
    };
}

export function create(parameters: Parameters): Gnosis["definition"] {
    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "HEXER" }, parameters),
        ...combat(parameters),
        hooks: hooks(parameters),
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { createWithTalent } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { initialDefenses } from "../trait.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Carnelian = Operator & ActionCapability<Carnelian> & SkillCapability<Carnelian>;

function createMode(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters, skill);

        case "S2":
            return createS2(parameters, skill);

        case "S3":
            return createS3(parameters, skill);
    }
}

export function create(parameters: Parameters): Carnelian["definition"] {
    const { attributes, skill } = parameters;
    const { attack, definition } = createMode(parameters);

    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "PHALANX_CASTER" }, parameters),
        ...mode<Carnelian>((_battle, self) => {
            const { activation } = self.skill;
            if (activation?.lifecycle !== "ACTIVE") {
                return null;
            }

            const { state } = activation;

            return "charged" in state && state.charged === true
                ? `${skill.type}_Enhance`
                : skill.type;
        }),
        hooks: Hooks.empty(),
        skill: { definition },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: null,
            definitions: [attack],
            select: (battle, self) => ({
                state: battle,
                value: self.skill.activation?.lifecycle === "ACTIVE" ? [attack.id] : [],
            }),
        },
    };
}
export function createCard(parameters: Parameters) {
    return createWithTalent(parameters, initialDefenses(parameters.trait));
}

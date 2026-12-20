import { sourceOutput } from "../../../../../core/battle/resource/hp/healing/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Skill, SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { withReturn, type Meltdown } from "./s3/card.js";
import { supply } from "./summons/card.js";
import { tacticalCoordination } from "./talent.js";

export type Mon3tr = Operator & ActionCapability<Mon3tr> & SkillCapability<Mon3tr>;

function combat(parameters: Parameters) {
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

export function create(parameters: Parameters): Mon3tr["definition"] {
    const { attributes, skill, speed, reconstruction } = parameters;
    const selected = combat(parameters);
    const hooks = supply(reconstruction);

    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "CHAIN_MEDIC" }, parameters),
        ...mode<Mon3tr>((_battle, self) => {
            if (parameters.skill.type !== "S3") {
                return null;
            }

            const { activation } = self.skill as Skill<object, Meltdown>;

            return activation?.lifecycle === "ACTIVE" && activation.state.journey
                ? "S3_Reborn"
                : null;
        }),
        hooks: speed
            ? hooks.set(
                  sourceOutput,
                  tacticalCoordination(speed, skill.type === "S2" ? skill.talentScale : 1),
              )
            : hooks,
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position, skill }: Parameters) {
    const base = createOperatorCard({ cost, redeployTime, placement: position });

    return skill.type === "S3" ? withReturn(base) : base;
}

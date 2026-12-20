import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { Skill, SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { moduleYHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { withReturn, type Pursuit } from "./card.js";
import { hooks } from "./talent.js";

export type Bellone = Operator & ActionCapability<Bellone> & SkillCapability<Bellone>;

function combat(parameters: Parameters) {
    const { skill } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(parameters.tactics, skill);

        case "S2":
            return createS2(parameters.tactics, skill);

        case "S3":
            return createS3(parameters.tactics, skill);
    }
}

export function create(parameters: Parameters): Bellone["definition"] {
    const { attributes } = parameters;
    const selected = combat(parameters);

    return {
        ...baseUnit(operatorId, { base: "GUARD", sub: "FIGHTER" }, parameters),
        ...mode<Bellone>((_battle, self) => {
            if (parameters.skill.type !== "S3") {
                return null;
            }

            const { activation } = self.skill as Skill<object, Pursuit>;

            return activation?.lifecycle === "ACTIVE" &&
                activation.state.first !== self.ref &&
                !activation.state.flight
                ? "S3_Resapwn"
                : null;
        }),
        hooks: hooks(parameters).merge(moduleYHooks(parameters.speed)),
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

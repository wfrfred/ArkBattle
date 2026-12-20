import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability, Skill } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import type { Mode } from "./flight.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";
import * as talent from "./talent.js";

export type Cloudtrail = Operator &
    ActionCapability<Cloudtrail> &
    SkillCapability<Cloudtrail> & { readonly skill: Skill<Mode> };

export function create(parameters: Parameters): Cloudtrail["definition"] {
    const { attributes, groundDefense, airScale, skill } = parameters;
    const behavior = skill.type === "S1" ? createS1(skill) : createS2(skill);
    const modes = {
        GROUND: null,
        TAKEOFF: `${skill.type}_TakeOff`,
        FLIGHT: skill.type,
        LANDING: `${skill.type}_Landing`,
    };

    return {
        ...baseUnit(operatorId, { base: "SPECIALIST", sub: "SKYRANGER" }, parameters),
        ...mode<Cloudtrail>((_battle, self) => modes[self.skill.state.phase]),
        skill: { definition: behavior.skill },
        hooks: talent.hooks(groundDefense, airScale),
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...behavior.action,
        },
    } satisfies Cloudtrail["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

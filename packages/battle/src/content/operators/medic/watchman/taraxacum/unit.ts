import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability, Skill } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../healing.js";
import type { Mode } from "./flight.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { operatorId, type Parameters } from "./parameters.js";
import { hooks } from "./talent.js";

export type Taraxacum = Operator &
    ActionCapability<Taraxacum> &
    SkillCapability<Taraxacum> & { readonly skill: Skill<Mode> };

export function create(parameters: Parameters): Taraxacum["definition"] {
    const { attributes, skill, talent } = parameters;
    const ground = createNormal("projectile_chr_taraxa_a", 11, {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 85,
        triggers: [{ type: "RELEASE", offsetTicks: 18 }],
        minScale: 0.1,
        maxScale: 1,
    });
    const behavior = skill.type === "S1" ? createS1(skill, ground) : createS2(skill, ground);
    const modes = {
        GROUND: null,
        TAKEOFF: `${skill.type}_FlyStart`,
        FLIGHT: `${skill.type}_FlyLoop`,
        LANDING: `${skill.type}_FlyEnd`,
    };

    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "WATCHMAN" }, parameters),
        hooks: hooks(talent),
        ...mode<Taraxacum>((_battle, self) => modes[self.skill.state.phase]),
        skill: { definition: behavior.skill },
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...behavior.action,
        },
    } satisfies Taraxacum["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

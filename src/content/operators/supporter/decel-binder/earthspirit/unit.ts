import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { createAttackUp } from "../../../common/skills.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createNormal } from "../action.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS2 } from "./s2.js";

export type Earthspirit = Operator & ActionCapability<Earthspirit> & SkillCapability<Earthspirit>;

export function create(p: Parameters): Earthspirit["definition"] {
    const attack = createNormal(
        "projectile_skgoat",
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 57,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        p.slowTicks,
    );

    return {
        ...baseUnit(operatorId, { base: "SUPPORTER", sub: "DECEL_BINDER" }, p),
        skill: {
            definition:
                p.skill.type === "S1"
                    ? createAttackUp({ ...p.skill, attack: p.skill.attackBonus })
                    : createS2(p.skill, p.slowTicks),
        },
        hooks: Hooks.empty(),
        action: {
            engagementAttack: null,
            ...actionAttributes(p.attributes.attackSpeed, p.attributes.baseAttackTime),
            definitions: [attack],
            ...(p.skill.type === "S2"
                ? {
                      select: (state, self) => ({
                          state,
                          value: self.skill.activation === null ? [attack.id] : [],
                      }),
                  }
                : {}),
        },
    } satisfies Earthspirit["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

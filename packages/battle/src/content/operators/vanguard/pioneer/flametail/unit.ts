import { Hooks } from "../../../../../core/hook.js";
import {
    hasExecution,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard, firstDeploymentAdjustment } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { blockedAttributes } from "../trait.js";
import { createNormal } from "./attack.js";
import { counterHooks } from "./counter.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { refundHooks, teamDodgeHooks } from "./team-dodge.js";

export type Flametail = Operator & ActionCapability<Flametail> & SkillCapability<Flametail>;

export function create(parameters: Parameters): Flametail["definition"] {
    const { attributes, skill, module, counter, teamDodge } = parameters;
    const hooks = (counter === null ? Hooks.empty() : counterHooks())
        .merge(teamDodge === null ? Hooks.empty() : teamDodgeHooks(teamDodge))
        .merge(
            module?.type === "X" ? blockedAttributes(module.attack, module.defense) : Hooks.empty(),
        )
        .merge(
            module?.type === "X" && module.refundDp !== null
                ? refundHooks(module.refundDp)
                : Hooks.empty(),
        );

    const base = {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "PIONEER" }, parameters),
        hooks,
    };
    const normal = createNormal(counter);
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };

    if (skill.type === "S1") {
        return {
            ...base,
            action: { ...action, definitions: [normal] },
            skill: { definition: createS1(skill) },
        };
    }

    if (skill.type === "S2") {
        const selected = createS2(skill, normal.id);

        return {
            ...base,
            action: {
                ...action,
                definitions: [normal, selected.cast],
                select: (battle, self) => ({
                    state: battle,
                    value: self.skill.activation?.lifecycle === "ACTIVE" ? [] : [normal.id],
                }),
            },
            skill: { definition: selected.skill },
        };
    }

    const selected = createS3(skill, counter, normal.id);

    return {
        ...base,
        action: {
            ...action,
            definitions: [normal, selected.action, selected.opening],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [
                          self.skill.activation?.lifecycle === "ACTIVE"
                              ? selected.action.id
                              : normal.id,
                      ],
            }),
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position, module }: Parameters) {
    const base = createOperatorCard({ cost, redeployTime, placement: position });

    return module?.type === "Y"
        ? firstDeploymentAdjustment(base, "flametail/first-deployment", module.firstCost)
        : base;
}

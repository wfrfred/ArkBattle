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
import { buildupHooks } from "./buildup.js";
import { firstCamouflageHooks } from "./camouflage.js";
import { operatorId, type Parameters } from "./parameters.js";
import { pursuitHooks } from "./pursuit.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";

export type Vulpisfoglia = Operator &
    ActionCapability<Vulpisfoglia> &
    SkillCapability<Vulpisfoglia>;

export function create(parameters: Parameters): Vulpisfoglia["definition"] {
    const { attributes, skill, module, pursuit, buildup } = parameters;
    const camouflage = module?.type === "Y" && module.firstCamouflage;
    const moduleHooks =
        module?.type === "X" ? blockedAttributes(module.attack, module.defense) : Hooks.empty();
    const hooks = (pursuit === null ? Hooks.empty() : pursuitHooks(pursuit))
        .merge(buildup === null ? Hooks.empty() : buildupHooks(buildup))
        .merge(moduleHooks)
        .merge(camouflage ? firstCamouflageHooks() : Hooks.empty());

    const base = {
        ...baseUnit(operatorId, { base: "VANGUARD", sub: "PIONEER" }, parameters),
        hooks,
    };
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    if (skill.type === "S1") {
        const selected = createS1(skill);

        return {
            ...base,
            action: { ...action, definitions: [selected.action] },
            skill: { definition: selected.skill },
        };
    }

    const normal = createNormal();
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

    const selected = createS3(skill);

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
        ? firstDeploymentAdjustment(base, "vulpisfoglia/first-deployment", module.firstCost)
        : base;
}

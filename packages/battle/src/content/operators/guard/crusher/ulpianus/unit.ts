import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { beforeRedeploy } from "../../../../../core/unit/capability/deployable/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import type { Shifter } from "../../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, operatorPlacement, type Operator } from "../../../common/unit.js";
import { moduleHooks } from "../module.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1/index.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3/index.js";
import { voyagePlacement, transferVoyage } from "./s3/movement.js";
import { createBloodline, healingHook } from "./talent.js";

export type Ulpianus = Operator & Shifter & ActionCapability<Ulpianus> & SkillCapability<Ulpianus>;

function combat(skill: Parameters["skill"], talent: ReceivingHook | null) {
    switch (skill.type) {
        case "S1":
            return createS1(skill);

        case "S2":
            return createS2(skill);

        case "S3":
            return createS3(skill, talent!);
    }
}

export function create(parameters: Parameters): Ulpianus["definition"] {
    const { attributes, skill, healing, blood } = parameters;
    const talent = healing && healingHook(healing, skill.type === "S2" ? skill.talentScale : 1);
    const base = baseUnit(operatorId, { base: "GUARD", sub: "CRUSHER" }, parameters);
    let hooks = (blood ? createBloodline(blood) : Hooks.empty()).merge(
        moduleHooks(parameters.module),
    );
    const selected = combat(skill, talent);
    if (skill.type === "S3") {
        hooks = hooks.set(beforeRedeploy, transferVoyage(talent!));
    }

    return {
        ...base,
        deployable:
            skill.type === "S3"
                ? {
                      ...base.deployable,
                      placementRestrictions: [
                          {
                              id: "ulpianus/voyage",
                              group: null,
                              value: voyagePlacement(operatorPlacement(parameters.position)),
                          },
                      ],
                  }
                : base.deployable,
        shifter: { baseForceLevel: { default: 0, min: null, max: null } },
        hooks: talent ? hooks.set(receiving, talent) : hooks,
        action: {
            engagementAttack: null,
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            ...selected.action,
        },
        skill: { definition: selected.skill },
    };
}

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return createOperatorCard({ cost, redeployTime });
}

import { Hooks } from "../../../../../core/hook.js";
import * as unitHooks from "../../../../../core/unit/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { ref as unitRef } from "../../../../../core/unit/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { healFree } from "../../../../../core/effects/protection.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import { install } from "../../../../../core/effect/index.js";
import type { Operator } from "../../../operator.js";
import { allyBursts } from "../../../../../core/effects/elemental/index.js";
import * as commonCapabilities from "../../../../common/capabilities.js";
import * as operatorCapabilities from "../../../capabilities.js";
import { createNormal, createSkill as createSkillAction } from "./action.js";
import { shieldEffect } from "./effect.js";
import { create as createSkill } from "./skill.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Mudrock = Operator & ActionCapability<Mudrock> & SkillCapability<Mudrock>;

export type Definition = Mudrock["definition"];

export function create(parameters: Parameters): Definition {
    const { attributes } = parameters;
    const shield = shieldEffect(parameters.shield);
    const normalAttack = createNormal();
    const action = createSkillAction(parameters.s2Action);
    const skill = createSkill(parameters.s2Skill, normalAttack, action);

    const definition = {
        baseDeploymentCost: attributes.cost,
        elemental: commonCapabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        id: operatorId,
        occupancy: { slot: "OCCUPANT" },
        range: { tiles: parameters.normalAttack.range },
        facing: { restrictions: [] },
        targetable: commonCapabilities.targetable("DEFAULT", attributes.taunt),
        deployable: operatorCapabilities.deployable(),
        vitality: commonCapabilities.vitality(attributes),
        offense: commonCapabilities.offense(attributes.attack),

        classification: {
            type: "OPERATOR",
            side: "ALLY",
            profession: "DEFENDER",
            subProfession: "JUGGERNAUT",
            extraProfessions: [],
            groupTags: parameters.groupTags,
        },
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        blocker: operatorCapabilities.blocker(attributes.blockCapacity),
        action: {
            ...commonCapabilities.actionAttributes(
                attributes.attackSpeed,
                attributes.baseAttackTime,
            ),
            definitions: [normalAttack, action],
            select: (battle, self) => ({
                state: battle,
                value: [self.skill.activation === null ? normalAttack.id : action.id],
            }),
        },
        skill: { definition: skill },
        hooks: Hooks.empty().set(unitHooks.entered, {
            id: "mudrock/install-initial-effects",
            priority: 0,
            invoke(state, self) {
                if (!hasVitality(self)) {
                    return { state, value: undefined };
                }

                const host = unitRef(self);
                state = install(state, host, shield, {
                    source: null,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;

                return {
                    state: install(state, host, healFree, {
                        source: null,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                    }).state,
                    value: undefined,
                };
            },
        }),
    } satisfies Definition;

    return definition;
}

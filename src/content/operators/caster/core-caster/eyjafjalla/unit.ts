import { allyBursts } from "../../../../../core/effects/elemental/index.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as capabilities from "../../../../common/capabilities.js";
import * as operators from "../../../capabilities.js";
import type { Operator } from "../../../operator.js";
import { create as createChant } from "./chant.js";
import { createIgnition } from "./ignition.js";
import { create as normalAttack } from "./normal.js";
import { operatorId, type Parameters } from "./parameters.js";
import { talentHooks } from "./talent.js";
import * as volcano from "./volcano.js";

export type Eyjafjalla = Operator & ActionCapability<Eyjafjalla> & SkillCapability<Eyjafjalla>;

export type Definition = Eyjafjalla["definition"];

function combat(parameters: Parameters): Pick<Definition, "action" | "skill"> {
    const { attributes, skill } = parameters;
    const period = capabilities.actionAttributes(attributes.attackSpeed, attributes.baseAttackTime);

    switch (skill.type) {
        case "CHANT":
            return {
                action: { ...period, definitions: [normalAttack(parameters)] },
                skill: { definition: createChant(skill) },
            };

        case "IGNITION": {
            const ignition = createIgnition(parameters, skill);

            return {
                action: { ...period, definitions: [ignition.action] },
                skill: { definition: ignition.skill },
            };
        }

        case "VOLCANO": {
            const normal = normalAttack(parameters);
            const eruption = volcano.createAction(parameters, skill);

            return {
                action: {
                    ...period,
                    definitions: [normal, eruption],
                    select: (state, self) => ({
                        state,
                        value: [self.skill.activation === null ? normal.id : eruption.id],
                    }),
                },
                skill: { definition: volcano.createSkill(skill, normal, eruption) },
            };
        }
    }
}

export function create(parameters: Parameters) {
    const { attributes } = parameters;

    return {
        id: operatorId,
        classification: {
            type: "OPERATOR",
            side: "ALLY",
            profession: "CASTER",
            subProfession: "CORE_CASTER",
            extraProfessions: [],
            groupTags: parameters.groupTags,
        },
        targetable: capabilities.targetable("DEFAULT", attributes.taunt),
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
        facing: { restrictions: [] },
        occupancy: { slot: "OCCUPANT" },
        blocker: operators.blocker(attributes.blockCapacity),
        deployable: operators.deployable(),
        vitality: capabilities.vitality(attributes),
        offense: capabilities.offense(attributes.attack),
        elemental: capabilities.elemental({
            maxEp: 1000,
            elementResistance: 0,
            damageResistance: 0,
            bursts: allyBursts,
        }),
        ...combat(parameters),
        hooks: talentHooks(parameters),
    } satisfies Definition;
}

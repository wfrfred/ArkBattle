import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import type { SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { mode } from "../../../../common/mode.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { createDirect, createNormal } from "./attack.js";
import { createField } from "./field.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { closingId, createS3 } from "./s3.js";

export type Eyjafjalla = Operator & ActionCapability<Eyjafjalla> & SkillCapability<Eyjafjalla>;

type Combat = Pick<Eyjafjalla["definition"], "action" | "skill">;

function combat(parameters: Parameters): Combat {
    const { attributes, ratio, skill } = parameters;
    const action = {
        engagementAttack: null,
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
    };
    const direct = createDirect(parameters);
    const normal = createNormal(ratio, direct);

    switch (skill.type) {
        case "S1": {
            const mode = createS1(skill, ratio, direct);

            return {
                action: {
                    ...action,
                    definitions: [normal, mode.opening, mode.attack],
                    select: (battle, self) => ({
                        state: battle,
                        value: [
                            self.skill.activation?.lifecycle === "ACTIVE"
                                ? mode.attack.id
                                : normal.id,
                        ],
                    }),
                },
                skill: { definition: mode.skill },
            };
        }

        case "S2": {
            const mode = createS2(skill, ratio, direct);

            return {
                action: {
                    ...action,
                    definitions: [normal, mode.cast],
                    select: (battle, self) => ({
                        state: battle,
                        value: self.skill.activation === null ? [normal.id] : [],
                    }),
                },
                skill: { definition: mode.skill },
            };
        }

        case "S3": {
            const mode = createS3(skill, parameters, direct);

            return {
                action: {
                    ...action,
                    definitions: [normal, mode.opening, mode.attack, mode.closing],
                    select: mode.select,
                },
                skill: { definition: mode.skill },
            };
        }
    }
}

export function create(parameters: Parameters): Eyjafjalla["definition"] {
    const { action, skill } = combat(parameters);
    const field =
        parameters.ash === null ? null : createField(parameters.ash, parameters.injurySpeed, null);

    return {
        ...baseUnit(operatorId, { base: "MEDIC", sub: "WANDERING_MEDIC" }, parameters),
        ...mode<Eyjafjalla>((_battle, self) =>
            self.action.actions.get(closingId)?.execution != null ? "S3_End" : null,
        ),
        hooks: Hooks.empty(),
        action,
        skill:
            field === null
                ? skill
                : {
                      definition: {
                          ...skill.definition,
                          onEnter: (battle, host) =>
                              install(battle, host, field, {
                                  source: host,
                                  scopes: [],
                                  resistable: false,
                                  durable: false,
                                  enabled: true,
                                  expiration: { type: "INFINITE" },
                              }).state,
                      },
                  },
    };
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

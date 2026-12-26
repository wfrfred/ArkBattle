import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { withStandaloneSupply, type Loadout } from "../../../common/loadout.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { hooks } from "../focus.js";
import { createNormal, type Gunner } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { typewriterCard } from "./summons/card.js";

export type Pozemka = Operator & Gunner;

function programs(parameters: Parameters) {
    const { skill, arcY } = parameters;

    switch (skill.type) {
        case "S1":
            return createS1(skill, arcY);

        case "S2":
            return createS2(skill, arcY);

        case "S3":
            return createS3(skill, parameters);
    }
}

export type TypewriterProgram = ReturnType<
    typeof createS1 | typeof createS2 | typeof createS3
>["typewriter"];

export function createLoadout(parameters: Parameters): Loadout<Pozemka["definition"]> {
    const { operator, typewriter } = programs(parameters);
    const { normal, select } = createNormal(parameters.arcY);
    const { attributes } = parameters;

    return {
        unitDefinition: {
            ...baseUnit(operatorId, { base: "SNIPER", sub: "HEAVYSHOOTER" }, parameters),
            action: {
                ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
                engagementAttack: null,
                definitions: [normal, ...operator.definitions],
                select: (battle, self) => select(battle, self, operator.active),
            },
            skill: { definition: operator.skill },
            hooks: hooks(parameters.focus, parameters.arcY),
        },
        associatedCards: [typewriterCard(parameters, typewriter)],
    };
}

export function create(parameters: Parameters): Pozemka["definition"] {
    return withStandaloneSupply(createLoadout(parameters));
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}

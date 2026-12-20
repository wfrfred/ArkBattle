import { actionAttributes } from "../../../common/capabilities.js";
import { body, type Waregeist } from "../../mechanics/waregeist/body.js";
import { createAttack, blades } from "./action.js";
import type { Parameters } from "./parameters.js";

export type Definition = Waregeist["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createAttack(parameters);

    return {
        ...body(parameters, blades(parameters, attack)),
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}

import { actionAttributes } from "../../../common/capabilities.js";
import { body, deathSpawn, type Waregeist } from "../../mechanics/waregeist/body.js";
import { createAttack } from "./action.js";
import { explosion } from "./explosion.js";
import type { Parameters } from "./parameters.js";

export type Definition = Waregeist["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createAttack(parameters);

    return {
        ...body(parameters, deathSpawn(parameters).merge(explosion(parameters))),
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}

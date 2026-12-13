import { createAttackUp } from "../../../common/skills.js";
import { createNormal } from "../attack.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kjera } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const action = createNormal<Kjera, DroneSlots>(
        () => initialDrones(1),
        createNormalVolley<DroneSlots>(parameters),
        normalTiming,
    );

    return {
        action,
        skill: createAttackUp({ ...skill, attack: skill.attackBonus }),
        definitions: [action],
    };
}

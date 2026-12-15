import { createAttackUp } from "../../../common/skills.js";
import { artsHit, createNormal, paired } from "../attack.js";
import { initialDrones, type DroneSlots } from "../drone.js";
import { createNormalVolley, normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Click } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const normal = createNormalVolley<DroneSlots>(parameters);
    const enhanced = paired<Click, DroneSlots>(
        parameters,
        "projectile_chr_cammou_s1",
        "projectile_chr_cammou_funnel_s1",
        artsHit,
    );
    const action = createNormal<Click, DroneSlots>(
        () => initialDrones(1),
        (battle, unit, target, action, attackHit) =>
            (unit.skill.activation === null ? normal : enhanced)(
                battle,
                unit,
                target,
                action,
                attackHit,
            ),
        normalTiming,
    );

    return {
        action,
        skill: createAttackUp({ ...skill, attack: skill.attackBonus }),
    };
}

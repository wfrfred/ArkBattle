import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { timing } from "../attack.js";
import { resetPair } from "../charge.js";
import { createNormal, ordinaryCharge, volley, type Combat } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viy } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    combat: Combat,
    startup: string,
) {
    const charge = ordinaryCharge(combat, timing(90, 14));
    const attack = volley("viy/s1", combat, charge, timing(90, 18), "projectile_chr_veen", {});
    const speed = actions.setSpeedContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const definition: skills.Definition<object, object, Viy> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetPair(update(battle, host, speed), host),
            onEnd: (battle, host) =>
                resetPair(update(battle, host, actions.removeSpeedContribution(skill.id)), host),
        },
    };

    return { charge, attack, definition, normal: createNormal(combat, charge) };
}

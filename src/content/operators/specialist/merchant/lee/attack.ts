import { createMeleeAttack } from "../../../common/attack.js";

export function createNormal() {
    return createMeleeAttack({
        id: "normal-attack",
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        },
    });
}

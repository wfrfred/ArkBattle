import { createMeleeAttack } from "../../../common/attack.js";

export function createAttack(id: string) {
    return createMeleeAttack({
        id,
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 38,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
}

export function createNormal() {
    return createAttack("normal-attack");
}

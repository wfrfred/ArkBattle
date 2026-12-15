import { createMeleeAttack } from "../../../common/attack.js";

export function createAttack(id: string, damageType: "PHYSICAL" | "ARTS") {
    return createMeleeAttack({
        id,
        damageType,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: null,
        },
    });
}

export function createNormal() {
    return createAttack("normal-attack", "PHYSICAL");
}

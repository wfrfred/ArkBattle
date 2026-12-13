import { createMeleeAttack } from "../../../common/attack.js";

export function createAttack(id: string, durationTicks: number, offsetTicks: number) {
    return createMeleeAttack({
        id,
        damageType: "PHYSICAL",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks,
            triggers: [{ type: "RELEASE", offsetTicks }],
            minScale: 0.1,
            maxScale: null,
        },
    });
}

export function createNormal() {
    return createAttack("normal-attack", 48, 14);
}

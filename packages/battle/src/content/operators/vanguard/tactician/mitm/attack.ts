import * as tactician from "../attack.js";

export function createRangedAttack(id: string, releaseTicks: number) {
    return tactician.createRangedAttack(
        id,
        {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
        },
        {
            id: "mitm/projectile",
            speedPerSecond: 10,
        },
    );
}

export function createNormal() {
    return createRangedAttack("normal-attack", 11);
}

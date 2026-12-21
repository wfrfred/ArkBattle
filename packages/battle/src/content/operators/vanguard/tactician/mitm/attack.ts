import * as tactician from "../attack.js";

export function createRangedAttack(id: string, projectileId: string, releaseTicks: number) {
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
            id: projectileId,
            speedPerSecond: 10,
        },
    );
}

export function createNormal() {
    return createRangedAttack("normal-attack", "projectile_chr_mitm", 11);
}

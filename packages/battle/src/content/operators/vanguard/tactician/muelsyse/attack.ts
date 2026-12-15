import * as tactician from "../attack.js";

export function createRangedAttack(id: string, releaseTicks: number, projectile: string) {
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
        { id: projectile, speedPerSecond: 7 },
    );
}

export function createNormal() {
    return createRangedAttack("normal-attack", 12, "projectile_chr_mlyss");
}

import * as tactician from "../attack.js";

export function createRangedAttack(id: string, releaseTicks: number) {
    return tactician.createRangedAttack(id, releaseTicks, {
        id: "mitm/projectile",
        speedPerSecond: 10,
    });
}

export function createNormal() {
    return createRangedAttack("normal-attack", 11);
}

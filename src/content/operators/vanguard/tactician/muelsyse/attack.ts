import * as tactician from "../attack.js";

export function createRangedAttack(id: string, releaseTicks: number, projectile: string) {
    return tactician.createRangedAttack(id, releaseTicks, { id: projectile, speedPerSecond: 7 });
}

export function createNormal() {
    return createRangedAttack("normal-attack", 12, "projectile_chr_mlyss");
}

import { resolveWalking, type Configuration } from "../common/parameters.js";

export const enemyId = "enemy_1000_gopro";

export const proId = "enemy_1000_gopro_2";

export function resolve(configuration: Configuration, raw: unknown) {
    return resolveWalking(configuration, raw, [enemyId, proId]).parameters;
}

export type Parameters = ReturnType<typeof resolve>;

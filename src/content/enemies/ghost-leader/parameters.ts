import { resolveWalking, type Configuration } from "../common/parameters.js";

export const enemyId = "enemy_1026_aghost";

export function resolve(configuration: Configuration, raw: unknown) {
    return resolveWalking(configuration, raw, [enemyId]).parameters;
}

export type Parameters = ReturnType<typeof resolve>;

import { resolveWalking, type Configuration } from "../common/parameters.js";

export const enemyId = "enemy_1007_slime";

export function resolve(configuration: Configuration, raw: unknown) {
    return resolveWalking(configuration, raw, [enemyId]).parameters;
}

export type Parameters = ReturnType<typeof resolve>;

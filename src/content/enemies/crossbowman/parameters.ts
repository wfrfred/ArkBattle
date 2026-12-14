import { numeric, resolveWalking, type Configuration } from "../common/parameters.js";

export const enemyId = "enemy_1003_ncbow";

export function resolve(configuration: Configuration, raw: unknown) {
    const { fields, parameters } = resolveWalking(configuration, raw, [enemyId]);

    return { ...parameters, rangeRadius: numeric(fields, "rangeRadius", 0) };
}

export type Parameters = ReturnType<typeof resolve>;

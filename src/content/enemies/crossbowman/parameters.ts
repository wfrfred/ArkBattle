import { mergeDefinedFields, selectEnemyLayers } from "../../../data/enemy-database.js";
import {
    readAttributes,
    readCombatParameters,
    readSpawnFacts,
    validateWalkingPrefab,
    numeric,
    type Configuration,
} from "../parameters.js";

export const enemyId = "enemy_1003_ncbow";

export function resolve(configuration: Configuration, raw: unknown) {
    const { id, layers } = selectEnemyLayers(
        raw,
        configuration.level,
        configuration.overwrittenData,
    );
    if (id !== enemyId) {
        throw new TypeError(`expected enemy ${enemyId}, got ${id}`);
    }

    const fields = mergeDefinedFields(layers);
    validateWalkingPrefab(fields, enemyId);
    const { stunImmune, ...combat } = readCombatParameters(readAttributes(layers), fields);
    if (stunImmune) {
        throw new TypeError("this enemy content does not implement stun immunity");
    }

    return {
        ...combat,
        rangeRadius: numeric(fields, "rangeRadius", 0),
        ...readSpawnFacts(fields),
        delayToBornTicks: 0,
    };
}

export type Parameters = ReturnType<typeof resolve>;

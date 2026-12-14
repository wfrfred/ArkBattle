import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1000_gopro";

export const proId = "enemy_1000_gopro_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId, proId]);
    assertPrefab(data.fields, id);
    assertNoStunImmunity(data.attributes);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

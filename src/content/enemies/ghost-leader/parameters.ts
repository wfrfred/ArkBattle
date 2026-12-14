import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1026_aghost";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    assertNoStunImmunity(data.attributes);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

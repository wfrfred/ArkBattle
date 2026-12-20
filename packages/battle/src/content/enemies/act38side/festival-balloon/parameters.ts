import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_10040_cnvbln";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

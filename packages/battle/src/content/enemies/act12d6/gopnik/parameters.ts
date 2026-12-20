import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2002_bearmi";

export const enhancedId = "enemy_2002_bearmi_2";

export const enemyIds = [enemyId, enhancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, enemyId);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

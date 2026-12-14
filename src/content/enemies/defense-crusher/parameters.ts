import type { EnemyData } from "../../../data/enemy-database.js";
import { readStunCombat } from "../common/charged-strike.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1045_hammer";

export const advancedId = "enemy_1045_hammer_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId, advancedId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        ...readStunCombat(data),
    };
}

export type Parameters = ReturnType<typeof resolve>;

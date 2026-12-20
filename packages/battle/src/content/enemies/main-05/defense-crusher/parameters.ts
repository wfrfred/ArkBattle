import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readStunCombat } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_1045_hammer";

export const advancedId = "enemy_1045_hammer_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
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

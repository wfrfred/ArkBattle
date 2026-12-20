import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readProp } from "../../mechanics/rebirth.js";

export const enemyId = "enemy_1288_duskls";

export const advancedId = "enemy_1288_duskls_2";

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
        prop: readProp(data),
    };
}

export type Parameters = ReturnType<typeof resolve>;

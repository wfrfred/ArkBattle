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

export const enemyId = "enemy_1292_duskld";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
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

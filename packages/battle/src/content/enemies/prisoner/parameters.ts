import type { EnemyData } from "../../../data/enemy-database.js";
import { readConfinement } from "../common/confinement.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1116_liprr";

export const experiencedId = "enemy_1116_liprr_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId, experiencedId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    return {
        confinement: readConfinement(board),

        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

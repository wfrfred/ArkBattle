import type { EnemyData } from "../../../data/enemy-database.js";
import { readExposure } from "../common/exposure.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1402_tgshd_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        exposure: readExposure(readTalentBlackboard(data)),
    };
}

export type Parameters = ReturnType<typeof resolve>;

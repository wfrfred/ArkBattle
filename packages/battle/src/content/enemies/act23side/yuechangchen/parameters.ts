import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1302_ymtro_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const capacity = value(readTalentBlackboard(data), "Bus.max_cnt");
    assertPositiveSafeInteger(capacity, "Bus.max_cnt");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        capacity,
    };
}

export type Parameters = ReturnType<typeof resolve>;

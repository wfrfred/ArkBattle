import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1328_cbjedi";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const loss = value(board, "unbalanced_bleed.damage");
    assertNonnegativeNumber(loss, "unbalanced_bleed.damage");
    const intervalSeconds = value(board, "unbalanced_bleed.interval");
    assertPositiveNumber(intervalSeconds, "unbalanced_bleed.interval");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        loss,
        intervalTicks: secondsToTicks(intervalSeconds),
    };
}

export type Parameters = ReturnType<typeof resolve>;

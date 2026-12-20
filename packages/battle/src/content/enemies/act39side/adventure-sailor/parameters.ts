import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_10043_sailor";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const speedScale = value(board, "MoveSpeedUp.move_speed");
    assertNonnegativeNumber(speedScale, "MoveSpeedUp.move_speed");
    const speedSeconds = value(board, "MoveSpeedUp.speed_up_duration");
    assertNonnegativeNumber(speedSeconds, "MoveSpeedUp.speed_up_duration");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        speedScale,
        speedTicks: secondsToTicks(speedSeconds),
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertNonnegativeNumber } from "../../../core/common/assert.js";
import { secondsToTicks } from "../../../core/tick.js";
import { value } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../common/parameters.js";

export const enemyId = "enemy_10083_hlbird";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const fearDuration = value(board, "SelfFear.fear");
    const speedDuration = value(board, "SelfFear.speed_duration");
    const speedScale = value(board, "SelfFear.move_speed");
    assertNonnegativeNumber(fearDuration, "SelfFear.fear");
    assertNonnegativeNumber(speedDuration, "SelfFear.speed_duration");
    assertNonnegativeNumber(speedScale, "SelfFear.move_speed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        selfFear: {
            fearTicks: secondsToTicks(fearDuration),
            speedTicks: secondsToTicks(speedDuration),
            speedScale,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

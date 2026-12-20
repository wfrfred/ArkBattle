import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10045_parrot";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    if (value(board, "Mode.mode") !== 0) {
        throw new TypeError("unsupported parrot mode");
    }

    const speedScale = value(board, "M0SpeedUp.move_speed");
    const speedDuration = value(board, "M0SpeedUp.duration");
    const stunDuration = value(board, "Stun.duration");
    assertPositiveNumber(speedScale, "M0SpeedUp.move_speed");
    assertPositiveNumber(speedDuration, "M0SpeedUp.duration");
    assertPositiveNumber(stunDuration, "Stun.duration");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        speedScale,
        speedTicks: secondsToTicks(speedDuration),
        stunTicks: secondsToTicks(stunDuration),
    };
}

export type Parameters = ReturnType<typeof resolve>;

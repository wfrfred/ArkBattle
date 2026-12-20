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

export const enemyId = "enemy_9006_actoxi";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const radius = value(board, "1.projectile_range");
    const duration = value(board, "1.projectile_life_time");
    const interval = value(board, "1.interval");
    const attackScale = value(board, "1.damage_atk_scale");
    assertNonnegativeNumber(radius, "1.projectile_range");
    assertPositiveNumber(duration, "1.projectile_life_time");
    assertPositiveNumber(interval, "1.interval");
    assertNonnegativeNumber(attackScale, "1.damage_atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        fog: {
            radius,
            durationTicks: secondsToTicks(duration),
            intervalTicks: secondsToTicks(interval),
            attackScale,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_10147_nsbomb";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const interval = value(board, "Passive.interval");
    assertPositiveNumber(interval, "Passive.interval");
    const radius = value(board, "Passive.range_radius");
    assertNonnegativeNumber(radius, "Passive.range_radius");
    const scale = value(board, "Passive.atk_scale");
    assertNonnegativeNumber(scale, "Passive.atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        intervalTicks: secondsToTicks(interval),
        radius,
        scale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

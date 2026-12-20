import {
    assert,
    assertNonnegativeNumber,
    assertPositiveNumber,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2085_skzjxd";

export const proId = "enemy_2085_skzjxd_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, enemyId);
    readSingleSkill(data, "Show");
    const board = readTalentBlackboard(data);
    const protection = value(board, "Weakness.damage_resistance");
    assertNonnegativeNumber(protection, "Weakness.damage_resistance");
    assert(protection <= 1, "Weakness.damage_resistance must not exceed 1", RangeError);
    const intervalSeconds = value(board, "ShowTrigger.interval");
    assertPositiveNumber(intervalSeconds, "ShowTrigger.interval");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        protection,
        intervalTicks: secondsToTicks(intervalSeconds),
    };
}

export type Parameters = ReturnType<typeof resolve>;

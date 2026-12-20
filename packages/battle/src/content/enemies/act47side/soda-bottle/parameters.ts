import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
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
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_10146_nscola";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const lossPerSecond = value(board, "Passive.fixed_value_damage");
    assertNonnegativeNumber(lossPerSecond, "Passive.fixed_value_damage");
    const speedBonus = value(board, "Passive.enemy_nscola[speed].move_speed");
    assertNonnegativeNumber(speedBonus, "Passive.enemy_nscola[speed].move_speed");
    const interval = value(board, "Passive.enemy_nscola[speed].interval");
    assertPositiveNumber(interval, "Passive.enemy_nscola[speed].interval");
    const limit = value(board, "Passive.enemy_nscola[speed].max_time");
    assertNonnegativeSafeInteger(limit, "Passive.enemy_nscola[speed].max_time");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        lossPerSecond,
        speedBonus,
        intervalTicks: secondsToTicks(interval),
        limit,
    };
}

export type Parameters = ReturnType<typeof resolve>;

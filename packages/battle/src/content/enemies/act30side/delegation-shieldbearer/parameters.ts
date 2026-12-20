import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1387_winshd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const limit = value(board, "ColdShield.max_stack_cnt");
    const intervalTicks = secondsToTicks(value(board, "ColdShield.interval"));
    assertPositiveSafeInteger(limit, "ColdShield.max_stack_cnt");
    assertPositiveSafeInteger(intervalTicks, "ColdShield interval ticks");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        shield: {
            limit,
            intervalTicks,
            defense: value(board, "ColdShield.def"),
            resistance: value(board, "ColdShield.magic_resistance"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readHeadshot } from "../../mechanics/pathfinder-shot.js";

export const enemyId = "enemy_1219_mtrbty";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const disarmTicks = secondsToTicks(value(board, "shotbuff.attack@headshot_disarmed_duration"));
    assertPositiveSafeInteger(disarmTicks, "HeadShot disarm duration");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        ...readHeadshot(data, board),
        disarmTicks,
    };
}

export type Parameters = ReturnType<typeof resolve>;

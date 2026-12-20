import { assertPositiveNumber, assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    readTalentBlackboard,
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1072_dlancer";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const interval = value(board, "rush.dlancer_t[trigger].interval");
    const triggers = value(board, "rush.dlancer_t[trigger].trig_cnt");
    assertPositiveNumber(interval, "charge interval");
    assertPositiveSafeInteger(triggers, "charge trigger count");

    return {
        id,
        charge: {
            speedBonus: value(board, "rush.dlancer_t[trigger].move_speed"),
            intervalTicks: secondsToTicks(interval),
            triggers,
            firstAttackScale: value(board, "firstattack.atk_scale"),
            delayTicks: 0,
        },
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

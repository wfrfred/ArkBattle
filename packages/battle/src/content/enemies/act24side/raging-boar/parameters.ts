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

export const enemyId = "enemy_1309_mhboar_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const interval = value(board, "Rush.mhboar_t[trigger].interval");
    const triggers = value(board, "Rush.mhboar_t[trigger].trig_cnt");
    assertPositiveNumber(interval, "charge interval");
    assertPositiveSafeInteger(triggers, "charge trigger count");

    return {
        id,
        charge: {
            speedBonus: value(board, "Rush.mhboar_t[trigger].move_speed"),
            intervalTicks: secondsToTicks(interval),
            triggers,
            firstAttackScale: value(board, "FirstAttack.atk_scale"),
            delayTicks: secondsToTicks(value(board, "Rush.mhboar_t_predelay.predelay")),
        },
        crashScale: value(board, "Crash.atk_scale"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

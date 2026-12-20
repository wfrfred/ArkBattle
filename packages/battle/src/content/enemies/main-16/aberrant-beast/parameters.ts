import { assert, assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_10127_rkmbst_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    readSingleSkill(data, "M1Start");
    const board = readTalentBlackboard(data);
    const protection = value(board, "M0Shield.damage_resistance");
    assertNonnegativeNumber(protection, "M0Shield.damage_resistance");
    assert(protection <= 1, "M0Shield.damage_resistance must not exceed 1", RangeError);
    const speedBonus = value(board, "M0Shield.attack_speed");
    assertNonnegativeNumber(speedBonus, "M0Shield.attack_speed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        protection,
        speedBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;

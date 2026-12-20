import { assert, assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_10097_crshd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const protection = value(board, "weakness.damage_resistance");
    assertNonnegativeNumber(protection, "weakness.damage_resistance");
    assert(protection <= 1, "weakness.damage_resistance must not exceed 1", RangeError);
    const neuralRatio = value(board, "block.ep_damage_ratio");
    assertNonnegativeNumber(neuralRatio, "block.ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        protection,
        neuralRatio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

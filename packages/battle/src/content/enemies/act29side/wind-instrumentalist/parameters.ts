import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1375_ltnclr";

export const witchKingId = "enemy_1375_ltnclr_2";

export const enemyIds = [enemyId, witchKingId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const attackPerStack = value(board, "atkboostCore.atk");
    assertNonnegativeNumber(attackPerStack, "atkboostCore.atk");
    const maxStacks = value(board, "atkboostCore.max_stack_count");
    assertPositiveSafeInteger(maxStacks, "atkboostCore.max_stack_count");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        attackPerStack,
        maxStacks,
    };
}

export type Parameters = ReturnType<typeof resolve>;

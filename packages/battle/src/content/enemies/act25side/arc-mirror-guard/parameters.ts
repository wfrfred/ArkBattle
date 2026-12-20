import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1329_cbshld";

export const leaderId = "enemy_1329_cbshld_2";

export const enemyIds = [enemyId, leaderId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const limit = value(board, "def_reduce.max_stack_cnt");
    assertPositiveSafeInteger(limit, "def_reduce.max_stack_cnt");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        wear: {
            limit,
            defensePerHit: value(board, "def_reduce.def") / limit,
            resistancePerHit: value(board, "def_reduce.magic_resistance") / limit,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

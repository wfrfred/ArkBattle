import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    readEnemyId,
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readWalkingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readRebirth } from "../../mechanics/bloodline/spawn.js";

export const enemyId = "enemy_1226_dklord";

export const advancedId = "enemy_1226_dklord_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const limit = value(board, "aura.max_valid_stack_cnt");
    assertPositiveSafeInteger(limit, "hatred limit");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readRebirth(board, "deathrattle", lookup),
        limit,
        attackBonus: value(board, "aura.atk"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

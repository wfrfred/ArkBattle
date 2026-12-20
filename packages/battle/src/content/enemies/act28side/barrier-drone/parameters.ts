import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_1355_mrfly";

export const proId = "enemy_1355_mrfly_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const resistanceBonus = value(board, "magdef_add.magic_resistance");
    assertNonnegativeNumber(resistanceBonus, "magdef_add.magic_resistance");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        resistanceBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;

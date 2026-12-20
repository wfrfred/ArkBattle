import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1161_tidmag";

export const proId = "enemy_1161_tidmag_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const erosionRatio = value(board, "EpDamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(erosionRatio, "EpDamage.attack@ep_damage_ratio");

    return {
        id,
        erosionRatio,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

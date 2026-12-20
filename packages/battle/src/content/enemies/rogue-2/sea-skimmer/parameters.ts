import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readWalkingSpeed,
    readMassLevel,
    readActionAttributes,
    readTalentBlackboard,
    numeric,
} from "../../common/parameters.js";

export const enemyId = "enemy_2025_syufo";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const epDamageRatio = value(board, "EpDamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(epDamageRatio, "EpDamage.attack@ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        epDamageRatio,
        rangeRadius: numeric(data.fields, "rangeRadius"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

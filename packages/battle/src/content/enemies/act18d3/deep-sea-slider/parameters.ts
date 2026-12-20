import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1148_dssbr";

export const enrichedId = "enemy_1148_dssbr_2";

export const enemyIds = [enemyId, enrichedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const epDamageRatio = value(readTalentBlackboard(data), "epdamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(epDamageRatio, "epdamage.attack@ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        epDamageRatio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

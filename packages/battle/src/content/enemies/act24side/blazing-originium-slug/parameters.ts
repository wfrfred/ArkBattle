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

export const enemyId = "enemy_1305_mhslim";

export const flamingId = "enemy_1305_mhslim_2";

export const enemyIds = [enemyId, flamingId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const epDamageRatio = value(readTalentBlackboard(data), "EpDamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(epDamageRatio, "EpDamage.attack@ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        epDamageRatio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

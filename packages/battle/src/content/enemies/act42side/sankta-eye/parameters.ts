import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readFlyingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readSelfFear } from "../../mechanics/self-fear.js";

export const enemyId = "enemy_10084_hlegle";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    const ammoCost = value(board, "DamageOrBullet.attack@minus_bullet");
    assertPositiveSafeInteger(ammoCost, "DamageOrBullet.attack@minus_bullet");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        selfFear: readSelfFear(board),
        ammoCost,
    };
}

export type Parameters = ReturnType<typeof resolve>;

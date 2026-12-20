import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readStunCombat } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_1160_hvyslr";

export const advancedId = "enemy_1160_hvyslr_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const drownDamage = value(readTalentBlackboard(data), "Drown.damage");
    assertNonnegativeNumber(drownDamage, "Drown.damage");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        ...readStunCombat(data),
        drownDamage,
    };
}

export type Parameters = ReturnType<typeof resolve>;

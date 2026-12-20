import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_10156_mncrer";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const healRadius = value(board, "Boom.projectile_range");
    assertPositiveNumber(healRadius, "Boom.projectile_range");
    const healScale = value(board, "Boom.heal_scale");
    assertNonnegativeNumber(healScale, "Boom.heal_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        healRadius,
        healScale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

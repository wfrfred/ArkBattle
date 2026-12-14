import { assertNonnegativeNumber } from "../../../core/common/assert.js";
import { value } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { readExposure } from "../common/exposure.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../common/parameters.js";

export const enemyId = "enemy_1407_hummbd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const exposeRadius = value(board, "Expose.range_radius");
    assertNonnegativeNumber(exposeRadius, "Expose.range_radius");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        exposeRadius,
        exposure: readExposure(board),
    };
}

export type Parameters = ReturnType<typeof resolve>;

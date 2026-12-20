import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_10122_uacann_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const radius = value(board, "ProjectileBoomRange.attack@projectile_range");
    assertNonnegativeNumber(radius, "ProjectileBoomRange.attack@projectile_range");
    const lifetime = value(board, "ProjectileBoomRange.attack@projectile_life_time");
    assertPositiveNumber(lifetime, "ProjectileBoomRange.attack@projectile_life_time");
    const power = value(board, "ProjectileBoomRange.attack@value");
    assertNonnegativeNumber(power, "ProjectileBoomRange.attack@value");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        burn: { radius, lifetimeTicks: secondsToTicks(lifetime), power },
        rangeRadius: numeric(data.fields, "rangeRadius"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

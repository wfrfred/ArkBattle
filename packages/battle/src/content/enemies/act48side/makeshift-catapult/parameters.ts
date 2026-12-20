import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readWalkingSpeed,
    readTalentBlackboard,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_10162_mnctpt";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const radius = value(board, "Attack.attack@projectile_range");
    assertPositiveNumber(radius, "splash radius");
    const intervalTicks = secondsToTicks(value(board, "Attack.attack@hit_interval"));
    if (value(board, "Attack.attack@times") !== 3 || intervalTicks !== 9) {
        throw new TypeError("expected three shots at 0.3 second intervals");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        radius,
        intervalTicks,
    };
}

export type Parameters = ReturnType<typeof resolve>;

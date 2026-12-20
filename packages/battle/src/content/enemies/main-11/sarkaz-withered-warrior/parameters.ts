import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1267_nhpbr";

export const proId = "enemy_1267_nhpbr_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const lowland = value(board, "PollutedDie.polluted_damage_low");
    assertNonnegativeNumber(lowland, "PollutedDie.polluted_damage_low");
    const highland = value(board, "PollutedDie.polluted_damage_high");
    assertNonnegativeNumber(highland, "PollutedDie.polluted_damage_high");
    const lifetimeTicks = secondsToTicks(value(board, "PollutedDie.projectile_life_time"));
    assertPositiveSafeInteger(lifetimeTicks, "PollutedDie.projectile_life_time");
    const radius = value(board, "PollutedDie.projectile_range");
    assertPositiveNumber(radius, "PollutedDie.projectile_range");

    return {
        id,
        lowland,
        highland,
        lifetimeTicks,
        radius,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

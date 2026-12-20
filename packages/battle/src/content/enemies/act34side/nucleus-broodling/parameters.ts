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

export const enemyId = "enemy_1439_dslntf";

export const proId = "enemy_1439_dslntf_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const neuralRatio = value(board, "1.ep_damage_ratio");
    assertNonnegativeNumber(neuralRatio, "1.ep_damage_ratio");
    const intervalTicks = secondsToTicks(value(board, "1.interval"));
    assertPositiveSafeInteger(intervalTicks, "1.interval");
    const radius = value(board, "1.range_radius");
    assertPositiveNumber(radius, "1.range_radius");

    return {
        id,
        moveBonus: value(board, "0.move_speed"),
        neuralRatio,
        intervalTicks,
        radius,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

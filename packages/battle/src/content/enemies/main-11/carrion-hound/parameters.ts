import {
    assertNonnegativeNumber,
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

export const enemyId = "enemy_1270_nhstlk";

export const proId = "enemy_1270_nhstlk_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const bleedingDamage = value(board, "Bleeding.attack@bleeding_damage");
    assertNonnegativeNumber(bleedingDamage, "Bleeding.attack@bleeding_damage");
    const durationTicks = secondsToTicks(value(board, "Bleeding.attack@duration"));
    assertPositiveSafeInteger(durationTicks, "Bleeding.attack@duration");

    return {
        id,
        bleedingDamage,
        durationTicks,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

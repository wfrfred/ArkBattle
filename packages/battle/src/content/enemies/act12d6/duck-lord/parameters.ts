import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2001_duckmi";

export const bandId = "enemy_2001_duckmi_2";

export const enemyIds = [enemyId, bandId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, enemyId);
    const board = readTalentBlackboard(data);
    const speedBonus = value(board, "run.attack@move_speed");
    assertNonnegativeNumber(speedBonus, "run.attack@move_speed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        speedBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1067_snslime";

export const alphaId = "enemy_1067_snslime_2";

export const enemyIds = [enemyId, alphaId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const cold = value(board, "boom.freeze");
    assertNonnegativeNumber(cold, "boom.freeze");
    const blastScale = value(board, "boom.atk_scale");
    assertNonnegativeNumber(blastScale, "boom.atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        blastScale,
        coldTicks: secondsToTicks(cold),
    };
}

export type Parameters = ReturnType<typeof resolve>;

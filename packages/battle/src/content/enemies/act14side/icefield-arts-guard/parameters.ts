import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1191_krgrg";

export const proId = "enemy_1191_krgrg_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const blastScale = value(board, "boom.atk_scale");
    assertNonnegativeNumber(blastScale, "boom.atk_scale");
    const coldSeconds = value(board, "boom.cold");
    assertPositiveNumber(coldSeconds, "boom.cold");
    const loss = value(board, "unbalanced_bleed.damage");
    assertNonnegativeNumber(loss, "unbalanced_bleed.damage");
    const intervalSeconds = value(board, "unbalanced_bleed.interval");
    assertPositiveNumber(intervalSeconds, "unbalanced_bleed.interval");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        blastScale,
        coldTicks: secondsToTicks(coldSeconds),
        loss,
        intervalTicks: secondsToTicks(intervalSeconds),
    };
}

export type Parameters = ReturnType<typeof resolve>;

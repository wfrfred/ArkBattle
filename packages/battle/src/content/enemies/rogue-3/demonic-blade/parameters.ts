import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_2048_smgrd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    if (board.find((entry) => entry.key === "BlackFog.range_id")?.valueStr !== "x-4") {
        throw new TypeError("expected x-4 black fog range");
    }

    const attackScale = value(board, "DamageUp.atk_scale");
    assertNonnegativeNumber(attackScale, "DamageUp.atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        attackScale,
        speed: value(board, "BlackFog.attack_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

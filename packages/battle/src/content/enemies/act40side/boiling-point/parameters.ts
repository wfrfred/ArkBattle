import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10054_cjhot";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const attackScale = value(board, "aoe.atk_scale");
    assertNonnegativeNumber(attackScale, "aoe.atk_scale");
    const elementRatio = value(board, "aoe.ep_damage_ratio");
    assertNonnegativeNumber(elementRatio, "aoe.ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        attackScale,
        elementRatio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

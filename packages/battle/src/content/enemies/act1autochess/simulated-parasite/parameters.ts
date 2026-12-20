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

export const enemyId = "enemy_9007_acelem";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const attackScale = value(board, "1.atk_scale");
    assertNonnegativeNumber(attackScale, "1.atk_scale");
    const elementScale = value(board, "1.ep_damage_scale");
    assertNonnegativeNumber(elementScale, "1.ep_damage_scale");

    return {
        id,
        attackScale,
        elementScale,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

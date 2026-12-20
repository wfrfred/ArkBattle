import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_10118_ymgprc";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const { board, strike } = readChargedStrike(data, "PowerAttack");
    const scale = value(board, "atk_scale");
    assertNonnegativeNumber(scale, "atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        scale,
        strike,
    };
}

export type Parameters = ReturnType<typeof resolve>;

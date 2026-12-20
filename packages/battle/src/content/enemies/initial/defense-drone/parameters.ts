import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_1017_defdrn";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const radius = value(board, "defup.range_radius");
    const defenseBonus = value(board, "defup.def");
    assertNonnegativeNumber(radius, "defup.range_radius");
    assertNonnegativeNumber(defenseBonus, "defup.def");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius,
        defenseBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;

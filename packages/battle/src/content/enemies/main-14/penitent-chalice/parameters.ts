import {
    assert,
    assertNonnegativeNumber,
    assertPositiveNumber,
} from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readFlyingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1430_lrrook";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const retainedScale = value(board, "takeDmg.damage_scale");
    assertNonnegativeNumber(retainedScale, "takeDmg.damage_scale");
    assert(retainedScale <= 1, "takeDmg.damage_scale must not exceed 1", RangeError);
    const radius = value(board, "takeDmg.range_radius");
    assertPositiveNumber(radius, "takeDmg.range_radius");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        retainedScale,
        radius,
    };
}

export type Parameters = ReturnType<typeof resolve>;

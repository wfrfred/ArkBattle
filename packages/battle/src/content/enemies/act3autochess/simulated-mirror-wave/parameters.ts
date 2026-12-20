import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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
import { readRefractionResistance } from "../../mechanics/refraction.js";

export const enemyId = "enemy_9031_acrefd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const radius = value(board, "refracting.range_radius");
    assertNonnegativeNumber(radius, "refracting.range_radius");
    const bonus = value(board, "refracting.acrefd[magic-resistance].magic_resistance");
    assertNonnegativeNumber(bonus, "refracting.acrefd[magic-resistance].magic_resistance");

    return {
        id,
        refractionResistance: readRefractionResistance(board),
        radius,
        bonus,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

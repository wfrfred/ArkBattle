import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1003_ncbow";

export function resolve(data: EnemyData) {
    assertNoStunImmunity(data.attributes);

    return {
        ...readBaseParameters(data, [enemyId]),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius", 0),
    };
}

export type Parameters = ReturnType<typeof resolve>;

import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    readActionAttributes,
    readBaseParameters,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1007_slime";

export function resolve(data: EnemyData) {
    assertNoStunImmunity(data.attributes);

    return {
        ...readBaseParameters(data, [enemyId]),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

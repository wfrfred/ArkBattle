import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    readBaseParameters,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1026_aghost";

export function resolve(data: EnemyData) {
    assertNoStunImmunity(data.attributes);

    return {
        ...readBaseParameters(data, [enemyId]),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

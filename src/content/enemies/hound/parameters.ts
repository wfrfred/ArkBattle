import type { EnemyData } from "../../../data/enemy-database.js";
import {
    assertNoStunImmunity,
    readActionAttributes,
    readBaseParameters,
    readMassLevel,
    readWalkingSpeed,
} from "../common/parameters.js";

export const enemyId = "enemy_1000_gopro";

export const proId = "enemy_1000_gopro_2";

export function resolve(data: EnemyData) {
    assertNoStunImmunity(data.attributes);

    return {
        ...readBaseParameters(data, [enemyId, proId]),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

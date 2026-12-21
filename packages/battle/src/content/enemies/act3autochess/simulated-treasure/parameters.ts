import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9038_achest";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const { teleportImmune, groundBoundImmune, ...attributes } = data.attributes;
    if (teleportImmune !== true || groundBoundImmune !== true || readWalkingSpeed(data) !== 0) {
        throw new TypeError(
            "expected stationary simulated treasure with teleport and ground bound immunity",
        );
    }

    return {
        id,
        ...readBaseParameters({ ...data, attributes }),
        massLevel: readMassLevel(attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

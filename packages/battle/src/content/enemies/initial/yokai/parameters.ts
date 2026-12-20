import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_1005_yokai";

export const mk2Id = "enemy_1005_yokai_2";

export const eliteId = "enemy_1005_yokai_3";

export const enemyIds = [enemyId, mk2Id, eliteId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const base = {
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };

    if (id === enemyId) {
        return { ...base, id, attackAction: null };
    }

    return {
        ...base,
        id,
        attackAction: {
            ...readActionAttributes(data.attributes),
            rangeRadius: numeric(data.fields, "rangeRadius"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readDeathrattle } from "../../mechanics/infestation/split.js";

export const enemyId = "enemy_1131_sbeast";

export const alphaId = "enemy_1131_sbeast_2";

export const enemyIds = [enemyId, alphaId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        deathrattle: readDeathrattle(data, lookup),
    };
}

export type Parameters = ReturnType<typeof resolve>;

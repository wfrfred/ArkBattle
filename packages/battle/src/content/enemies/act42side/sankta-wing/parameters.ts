import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readSelfFear } from "../../mechanics/self-fear.js";

export const enemyId = "enemy_10083_hlbird";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        selfFear: readSelfFear(board),
    };
}

export type Parameters = ReturnType<typeof resolve>;

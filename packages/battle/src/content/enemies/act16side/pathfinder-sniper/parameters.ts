import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readHeadshot } from "../../mechanics/pathfinder-shot.js";

export const enemyId = "enemy_1213_mtrsnp";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        ...readHeadshot(data, board),
    };
}

export type Parameters = ReturnType<typeof resolve>;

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

export const enemyId = "enemy_1137_plasm";

export const tumorId = "enemy_1138_tumor";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId, tumorId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        speedPenalty:
            id === tumorId ? value(readTalentBlackboard(data), "atkSpeedDown.attack_speed") : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

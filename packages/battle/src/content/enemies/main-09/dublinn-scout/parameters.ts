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
import { readRefractionResistance } from "../../mechanics/refraction.js";

export const enemyId = "enemy_1166_dusbr";

export const leaderId = "enemy_1166_dusbr_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId, leaderId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        refractionResistance: readRefractionResistance(readTalentBlackboard(data)),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

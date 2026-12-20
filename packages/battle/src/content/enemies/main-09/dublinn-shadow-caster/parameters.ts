import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readRefractionResistance } from "../../mechanics/refraction.js";

export const enemyId = "enemy_1168_dumage";

export const leaderId = "enemy_1168_dumage_2";

export const enemyIds = [enemyId, leaderId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        refractionResistance: readRefractionResistance(readTalentBlackboard(data)),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

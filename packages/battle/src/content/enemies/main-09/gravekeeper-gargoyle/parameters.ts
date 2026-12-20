import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    numeric,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readRefractionResistance } from "../../mechanics/refraction.js";

export const enemyId = "enemy_1172_dugago";

export const advancedId = "enemy_1172_dugago_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        refractionResistance: readRefractionResistance(board),
        stoneTicks: secondsToTicks(value(board, "stone.duration")),
        defenseBonus: value(board, "stone.def"),
        resistanceBonus: value(board, "stone.magic_resistance"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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
import { readConfinement } from "../../mechanics/confinement.js";

export const enemyId = "enemy_1121_lifbos";

export const legendaryId = "enemy_1121_lifbos_2";

export const enemyIds = [enemyId, legendaryId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const defenseBonus = value(board, "confinement.def");
    assertNonnegativeNumber(defenseBonus, "confinement.def");

    return {
        confinement: readConfinement(board),
        defenseBonus,

        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

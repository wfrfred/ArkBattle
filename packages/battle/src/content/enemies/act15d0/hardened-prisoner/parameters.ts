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

export const enemyId = "enemy_1119_vofsd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const resistanceBonus = value(board, "liberty.magic_resistance");
    assertNonnegativeNumber(resistanceBonus, "liberty.magic_resistance");
    const recoveryBonus = value(board, "liberty.hp_recovery_per_sec");
    assertNonnegativeNumber(recoveryBonus, "liberty.hp_recovery_per_sec");

    return {
        confinement: readConfinement(board),
        resistanceBonus,
        recoveryBonus,

        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

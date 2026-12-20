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

export const enemyId = "enemy_10229_agactr_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const radius = value(board, "AuraAttributeUp.range_radius");
    const speedBonus = value(board, "AuraAttributeUp.attack_speed");
    const resistanceBonus = value(board, "AuraAttributeUp.magic_resistance");
    assertNonnegativeNumber(radius, "AuraAttributeUp.range_radius");
    assertNonnegativeNumber(speedBonus, "AuraAttributeUp.attack_speed");
    assertNonnegativeNumber(resistanceBonus, "AuraAttributeUp.magic_resistance");

    if (value(board, "AuraAttributeUp.def") !== 0) {
        throw new TypeError("unsupported dazzling chef defense bonus");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        radius,
        speedBonus,
        resistanceBonus,
    };
}

export type Parameters = ReturnType<typeof resolve>;

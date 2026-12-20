import { assertFiniteNumber, assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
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

export const enemyId = "enemy_1174_duholy";

export const proId = "enemy_1174_duholy_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const fieldRadius = value(board, "traitAbility.range_radius");
    assertNonnegativeNumber(fieldRadius, "traitAbility.range_radius");
    const speedChange = value(board, "traitAbility.attack_speed");
    assertFiniteNumber(speedChange, "traitAbility.attack_speed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        refractionResistance: readRefractionResistance(board),
        fieldRadius,
        speedChange,
    };
}

export type Parameters = ReturnType<typeof resolve>;

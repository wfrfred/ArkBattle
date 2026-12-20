import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1234_dsubrl";

export const proId = "enemy_1234_dsubrl_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);

    const neuralRatio = value(board, "EpDamage.ep_damage_ratio");
    assertNonnegativeNumber(neuralRatio, "EpDamage.ep_damage_ratio");

    return {
        id,
        resistanceRatio: -value(board, "Buff.one_minus_status_resistance"),
        neuralRatio,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        massLevel: readMassLevel(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

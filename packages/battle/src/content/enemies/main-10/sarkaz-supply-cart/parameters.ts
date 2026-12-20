import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1224_dsuply";

export const proId = "enemy_1224_dsuply_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const key =
        id === enemyId ? "aura.enemy_dsuply_t[attr_buff]" : "aura.enemy_dsuply_2_t[attr_buff]";
    const attackBonus = value(board, `${key}.atk`);
    assertNonnegativeNumber(attackBonus, `${key}.atk`);
    const limit = value(board, `${key}.max_valid_stack_cnt`);
    assertPositiveSafeInteger(limit, `${key}.max_valid_stack_cnt`);
    const elementRatio = value(board, "aura.ep_damage_ratio");
    assertNonnegativeNumber(elementRatio, "aura.ep_damage_ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        attackBonus,
        limit,
        elementRatio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

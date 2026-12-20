import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readSingleSkill,
    readSkillBlackboard,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1299_ymkilr";

export const proId = "enemy_1299_ymkilr_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const entry = readSingleSkill(data, "InvisibleCombat");
    const skill = readSkillBlackboard(entry);
    const scale = value(skill, "atk_scale");
    assertNonnegativeNumber(scale, "atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        scale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1406_chghmr";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skill = readSingleSkill(data, "PowerHit");
    if (skill.spCost !== 0 || skill.cooldown !== 0 || skill.initCooldown !== 0) {
        throw new TypeError("expected PowerHit without cost or cooldown");
    }

    const board = readSkillBlackboard(skill);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        attackBonus: value(board, "atk"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

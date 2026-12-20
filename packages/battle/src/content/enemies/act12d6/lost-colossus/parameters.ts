import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readSkillBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2003_rockman";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "StunAttack");
    const board = readSkillBlackboard(skill);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        attackScale: value(board, "atk_scale"),
        stunTicks: secondsToTicks(value(board, "stun")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

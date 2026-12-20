import { value } from "../../../../data/blackboard.js";
import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1404_msnip";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "CrossAttack");
    if (skill.spCost !== 0) {
        throw new TypeError("expected CrossAttack without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);

    if (value(skillBoard, "duration") !== 2) {
        throw new RangeError("unsupported CrossAttack channel");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        stunTicks: secondsToTicks(value(skillBoard, "stun")),
        scale: value(skillBoard, "atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

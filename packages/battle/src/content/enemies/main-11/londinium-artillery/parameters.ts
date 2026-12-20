import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readSingleSkill,
    readSkillBlackboard,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readWalkingSpeed,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_1273_stmgun_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const skill = readSingleSkill(data, "Cannon");
    if (skill.spCost !== 0 || skill.priority !== 0) {
        throw new TypeError("unsupported Cannon configuration");
    }

    const skillBoard = readSkillBlackboard(skill);
    const scale = value(skillBoard, "atk_scale");
    assertPositiveNumber(scale, "bombardment multiplier");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        scale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

import { assertPositiveNumber, assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readSingleSkill,
    readSkillBlackboard,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1429_lrwzrd";

export const proId = "enemy_1429_lrwzrd_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const skill = readSingleSkill(data, "Laser");
    if (skill.spCost !== 0 || skill.initCooldown !== 0) {
        throw new TypeError("unsupported Laser configuration");
    }

    const board = readSkillBlackboard(skill);
    const scale = value(board, "atk_scale");
    assertPositiveNumber(scale, "atk_scale");
    const cooldownTicks = secondsToTicks(numeric(skill, "cooldown"));
    assertPositiveSafeInteger(cooldownTicks, "cooldown");
    const step = value(board, "atk_step");
    assertPositiveNumber(step, "atk_step");
    const ladder = value(board, "atk_ladder");
    assertPositiveNumber(ladder, "atk_ladder");

    return {
        scale,
        cooldownTicks,
        step,
        ladder,
        id,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

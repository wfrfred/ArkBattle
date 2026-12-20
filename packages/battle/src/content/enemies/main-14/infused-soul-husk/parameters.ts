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

export const enemyId = "enemy_1431_lrmzrd";

export const proId = "enemy_1431_lrmzrd_2";

export const enemyIds = [enemyId, proId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const skill = readSingleSkill(data, "summonFireball");
    if (skill.spCost !== 0 || skill.initCooldown !== 0) {
        throw new TypeError("unsupported summonFireball configuration");
    }

    const board = readSkillBlackboard(skill);
    const scale = value(board, "atk_scale");
    assertPositiveNumber(scale, "atk_scale");
    const cooldownTicks = secondsToTicks(numeric(skill, "cooldown"));
    assertPositiveSafeInteger(cooldownTicks, "cooldown");
    const limit = value(board, "max_projectile_count");
    assertPositiveSafeInteger(limit, "max_projectile_count");

    return {
        scale,
        cooldownTicks,
        limit,
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

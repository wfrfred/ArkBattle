import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readSingleSkill,
    readSkillBlackboard,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readWalkingSpeed,
    readTalentBlackboard,
    readMassLevel,
} from "../../common/parameters.js";

export const enemyId = "enemy_10044_wintun";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "BlockedBoom");
    if (skill.spCost !== 0 || skill.priority !== 0) {
        throw new TypeError("unsupported BlockedBoom configuration");
    }

    const skillBoard = readSkillBlackboard(skill);
    if (skill.initCooldown !== 0 || skill.cooldown !== 0) {
        throw new TypeError("expected a one-shot skill without cooldown");
    }

    const speedScale = value(board, "1.move_speed");
    const attackSpeedBonus = value(skillBoard, "attack_speed");
    const dodgeChance = value(skillBoard, "prob");
    const durationTicks = secondsToTicks(value(skillBoard, "fixed_duration"));
    const scale = value(skillBoard, "blockee_atk_scale");
    assertPositiveNumber(speedScale, "speed scale");
    assertPositiveNumber(attackSpeedBonus, "attack speed bonus");
    assertPositiveNumber(durationTicks, "barrel buff duration");
    assertPositiveNumber(scale, "barrel damage scale");

    if (!(dodgeChance >= 0 && dodgeChance <= 1)) {
        throw new RangeError("invalid physical dodge chance");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        speedScale,
        attackSpeedBonus,
        dodgeChance,
        durationTicks,
        scale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

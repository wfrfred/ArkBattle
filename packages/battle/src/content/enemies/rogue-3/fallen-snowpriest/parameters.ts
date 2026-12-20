import {
    assertPositiveSafeInteger,
    assertPositiveNumber,
    assertNonnegativeNumber,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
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
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2050_smsha";

function readChain(board: Blackboard, prefix: string) {
    const maxTargets = value(board, prefix + "chain.max_target");
    const jumpRadius = value(board, prefix + "projectile_range");
    const jumpMultiplier = value(board, prefix + "chain.atk_scale");
    assertPositiveSafeInteger(maxTargets, "chain targets");
    assertPositiveNumber(jumpRadius, "jump radius");
    assertNonnegativeNumber(jumpMultiplier, "jump multiplier");

    return { maxTargets, jumpRadius, jumpMultiplier };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "ChainBuff");
    const board = readSkillBlackboard(skill);
    const coldTicks = secondsToTicks(value(talent, "Attack.attack@freeze"));
    const durationTicks = secondsToTicks(value(board, "duration"));
    assertPositiveSafeInteger(coldTicks, "cold ticks");
    assertPositiveSafeInteger(durationTicks, "gift ticks");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        cold: { type: "COLD" as const, ...readChain(talent, "Attack.attack@"), coldTicks },
        gift: {
            type: "GIFT" as const,
            ...readChain(board, ""),
            initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
            attackScale: value(board, "atk_scale"),
            moveBonus: value(board, "move_speed"),
            speedBonus: value(board, "attack_speed"),
            durationTicks,
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

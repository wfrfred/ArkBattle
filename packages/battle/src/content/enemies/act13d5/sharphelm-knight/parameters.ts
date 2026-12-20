import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    numeric,
    readTalentBlackboard,
    readSingleSkill,
    readSkillBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_1104_lfkght";

export const captainId = "enemy_1104_lfkght_3";

export const enemyIds = [enemyId, captainId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "AtkDesWeaken");
    const board = readSkillBlackboard(skill);
    const attackScale = 1 + value(board, "atk");
    assertNonnegativeNumber(attackScale, "weaken attack scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        rebornTicks: secondsToTicks(value(readTalentBlackboard(data), "reborn.duration")),
        attackScale,
        durationTicks: secondsToTicks(value(board, "duration")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

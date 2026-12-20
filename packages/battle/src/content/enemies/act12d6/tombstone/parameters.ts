import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2008_flking";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "refreshshield");
    const board = readSkillBlackboard(skill);
    const rangedScale = value(readTalentBlackboard(data), "atkdown.atk_scale");
    const hpRatio = value(board, "hp_ratio");
    assertNonnegativeNumber(rangedScale, "ranged attack scale");
    assertNonnegativeNumber(hpRatio, "shield HP ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangedScale,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        shield: {
            hpRatio,
            initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

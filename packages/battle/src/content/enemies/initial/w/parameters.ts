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
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1504_cqbw";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "C4");
    const board = readSkillBlackboard(skill);
    const attackScale = value(board, "atk_scale");
    const radius = value(board, "range_radius");
    assertNonnegativeNumber(attackScale, "C4 attack scale");
    assertNonnegativeNumber(radius, "C4 radius");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        c4: {
            attackScale,
            radius,
            initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

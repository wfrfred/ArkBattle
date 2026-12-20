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
    readFlyingSpeed,
    readMassLevel,
    readSingleSkill,
    readSkillBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_1040_bombd";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "boomb");
    if (skill.spCost !== 0) {
        throw new TypeError("expected boomb without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);
    const speedScale = value(skillBoard, "move_speed");
    assertNonnegativeNumber(speedScale, "boomb move_speed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        speedScale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

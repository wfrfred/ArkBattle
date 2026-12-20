import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readSingleSkill,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9040_accrit";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "Critical");
    if (skill.spCost !== 0 || skill.cooldown !== 0 || skill.initCooldown !== 0) {
        throw new TypeError("expected Critical with zero SP cost and cooldown");
    }

    const board = readTalentBlackboard(data);
    const scale = value(board, "CriticalHit.damage_scale");
    assertNonnegativeNumber(scale, "CriticalHit.damage_scale");
    const duration = value(board, "CriticalHit.duration");
    assertNonnegativeNumber(duration, "CriticalHit.duration");

    return {
        id,
        scale,
        duration,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

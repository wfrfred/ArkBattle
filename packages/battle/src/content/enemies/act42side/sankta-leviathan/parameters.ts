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
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readSelfFear } from "../../mechanics/self-fear.js";

export const enemyId = "enemy_10085_hllevi_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "Roar");
    if (skill.spCost !== 0) {
        throw new TypeError("expected Roar without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);
    const duration = value(skillBoard, "duration");
    assertNonnegativeNumber(duration, "Roar duration");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        selfFear: readSelfFear(board),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        durationTicks: secondsToTicks(duration),
        speedDown: value(skillBoard, "attack_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

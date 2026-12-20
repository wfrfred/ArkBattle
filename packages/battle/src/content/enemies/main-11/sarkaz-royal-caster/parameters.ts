import { value } from "../../../../data/blackboard.js";
import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1275_dwlock_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "DeathEye");
    if (skill.spCost !== 0) {
        throw new TypeError("expected DeathEye without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        skillRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        normalRatio: value(board, "empty.attack@ep_damage_ratio"),
        scale: value(skillBoard, "atk_scale"),
        durationTicks: secondsToTicks(value(skillBoard, "hit_duration")),
        finishRatio: value(skillBoard, "ep_damage_ratio"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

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

export const enemyId = "enemy_1409_bdguad_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "CrossBomb");
    if (skill.spCost !== 0) {
        throw new TypeError("expected CrossBomb without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);
    const board = readTalentBlackboard(data);
    if (value(skillBoard, "times") !== 2) {
        throw new RangeError("expected two CrossBomb shells");
    }

    const resistanceRatio = value(board, "DmgResist.damage_resistance");
    if (resistanceRatio < 0 || resistanceRatio > 1) {
        throw new RangeError("invalid damage resistance");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        resistanceRatio,
        radius: value(skillBoard, "projectile_range"),
        scale: value(skillBoard, "atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

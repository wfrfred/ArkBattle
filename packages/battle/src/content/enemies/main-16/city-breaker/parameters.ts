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
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_10123_uareap";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "SkyProjectile");
    if (skill.spCost !== 0) {
        throw new TypeError("expected SkyProjectile without SP cost");
    }

    const skillBoard = readSkillBlackboard(skill);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        scale: value(skillBoard, "atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

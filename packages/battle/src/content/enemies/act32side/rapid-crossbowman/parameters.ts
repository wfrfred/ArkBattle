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
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1403_gunsho";

export const advancedId = "enemy_1403_gunsho_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "CrossAttack");
    if (skill.spCost !== 0) {
        throw new TypeError("expected CrossAttack without SP cost");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

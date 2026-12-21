import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readNamedSkill,
    readSkillBlackboard,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1511_mdrock";

function shield(board: Blackboard, prefix: "shield." | "") {
    const capacity = value(board, `${prefix}dynamic`);
    assertPositiveNumber(capacity, "Mudrock shield capacity");

    return {
        capacity,
        maxHpBonus: value(board, `${prefix}max_hp`),
        speedBonus: value(board, `${prefix}attack_speed`),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const skill = readNamedSkill(data, "RefreshShield");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        attackBonus: value(talent, "charge.attack@enemy_mdrock_s_1[charge].atk"),
        // Level 1's bare keys are assumed to supersede the inherited shield.* entries.
        initialShield: shield(talent, data.level === 0 ? "shield." : ""),
        refresh: {
            initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
            shield: shield(readSkillBlackboard(skill), ""),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

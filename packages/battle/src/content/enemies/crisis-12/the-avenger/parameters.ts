import { assertPositiveNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1539_reid";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const skill = readSingleSkill(data, "Rush");
    const rush = readSkillBlackboard(skill);
    const talents = readTalentBlackboard(data);
    if (
        skill.spCost !== 0 ||
        skill.priority !== 0 ||
        value(talents, "AtkUp.damage_resistance") !== 0 ||
        value(talents, "Reborn.invincible") !== 0
    ) {
        throw new TypeError("unsupported the-avenger configuration");
    }

    const radius = value(rush, "range_radius");
    assertPositiveNumber(radius, "Rush radius");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        massLevel: readMassLevel(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        threshold: value(talents, "atkup.hp_ratio"),
        attackBonus: value(talents, "AtkUp.atk"),
        rebirth: {
            ticks: secondsToTicks(value(talents, "Reborn.duration")),
            ratio: value(talents, "Reborn.hp_ratio"),
            rechargeRatio: 0.5,
        },
        radius,
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        rushTicks: secondsToTicks(value(rush, "duration")),
        speedBonus: value(rush, "move_speed"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

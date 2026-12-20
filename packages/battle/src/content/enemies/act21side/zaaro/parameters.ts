import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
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
    readNamedSkill,
    readSkillBlackboard,
    readSpData,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1535_wlfmster";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const sp = readSpData(data);
    const cage = readNamedSkill(data, "FearCage");
    const fear = readSkillBlackboard(cage);
    const calling = readNamedSkill(data, "WildCalling");
    const wild = readSkillBlackboard(calling);
    if (
        sp.spType !== "INCREASE_WITH_TIME" ||
        cage.spCost !== sp.maxSp ||
        cage.cooldown !== 0 ||
        cage.initCooldown !== 0 ||
        calling.spCost !== 0
    ) {
        throw new TypeError("unsupported Zaaro skill costs or cooldowns");
    }

    const targets = value(fear, "max_target");
    const bleedSeconds = value(fear, "duration_bleed");
    assertPositiveSafeInteger(targets, "FearCage max_target");
    assertPositiveSafeInteger(bleedSeconds, "FearCage duration_bleed");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        initial: numeric(sp, "initSp"),
        capacity: numeric(sp, "maxSp"),
        increment: numeric(sp, "increment"),
        damageResistanceRatio: value(talent, "Passive.damage_resistance"),
        passiveSp: value(talent, "Passive.sp"),
        rebirthTicks: secondsToTicks(value(talent, "Reborn.duration")),
        attackBonus: value(talent, "Passive2.atk"),
        intervalChange: value(talent, "Passive2.base_attack_time"),
        invincibleTicks: secondsToTicks(value(talent, "Passive2.invincible_time")),
        cage: {
            targets,
            bleedSeconds,
            attackSpeed: value(fear, "attack_speed"),
            chargeTicks: secondsToTicks(value(fear, "duration_s")),
            refund: value(fear, "sp"),
            lossRatio: value(fear, "hp_ratio"),
            offset: value(fear, "hp_ratio_offset"),
            waitTicks: secondsToTicks(value(fear, "duration_wait")),
        },
        calling: {
            initialTicks: secondsToTicks(numeric(calling, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(calling, "cooldown")),
            durationTicks: secondsToTicks(value(wild, "duration")),
            sp: value(wild, "sp"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

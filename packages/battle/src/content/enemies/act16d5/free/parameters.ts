import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import type { JsonObject } from "../../../../data/json.js";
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

export const enemyId = "enemy_1517_xi";

function spell(skill: JsonObject, board = readSkillBlackboard(skill)) {
    return {
        priority: numeric(skill, "priority"),
        initialTicks: secondsToTicks(numeric(skill, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
        multiplier: value(board, "atk_scale"),
    };
}

function mark(data: EnemyData, id: "CrossAttackMark" | "CrossAttackMarkReborn") {
    const skill = readNamedSkill(data, id);
    if (skill.priority !== 1 || skill.initCooldown !== 0) {
        throw new TypeError("unsupported Cross Attack mark timing");
    }

    return { id, cooldownTicks: secondsToTicks(numeric(skill, "cooldown")) };
}

function shield(data: EnemyData, id: "ShieldBurst" | "ShieldBurstReborn") {
    const skill = readNamedSkill(data, id);
    const board = readSkillBlackboard(skill);

    return {
        id,
        ...spell(skill, board),
        radius: value(board, "range_radius"),
        capacity: value(board, "dynamic"),
        durationTicks: secondsToTicks(value(board, "duration")),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const initial = value(board, "yinyang.dynamic");
    if (initial !== 1 && initial !== 0) {
        throw new RangeError("invalid initial yin-yang mode");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        startsYang: initial === 1,
        same: value(board, "yinyang.buff_yinyang[same].atk_scale"),
        different: value(board, "yinyang.buff_yinyang[diff].atk_scale"),
        rebirthTicks: secondsToTicks(value(board, "reborn.duration")),
        invincibleTicks: secondsToTicks(value(board, "reborn.invincible")),
        attackBonus: value(board, "reborn.atk"),
        mark: mark(data, "CrossAttackMark"),
        rebornMark: mark(data, "CrossAttackMarkReborn"),
        cross: spell(readNamedSkill(data, "CrossAttack")),
        shield: shield(data, "ShieldBurst"),
        rebornShield: shield(data, "ShieldBurstReborn"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

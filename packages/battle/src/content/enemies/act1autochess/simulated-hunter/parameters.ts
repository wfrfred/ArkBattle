import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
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

export const enemyIds = ["enemy_9017_achunt", "enemy_9017_achunt_2"] as const;

function amount(board: Blackboard, key: string) {
    const raw = value(board, key);
    assertNonnegativeNumber(raw, key);

    return raw;
}

function ticks(board: Blackboard, key: string) {
    const seconds = value(board, key);
    assertPositiveNumber(seconds, key);

    return secondsToTicks(seconds);
}

function timing(raw: JsonObject) {
    if (raw.priority !== 0 || raw.spCost !== 0) {
        throw new TypeError(`unsupported hunter skill ${String(raw.prefabKey)}`);
    }

    return {
        initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
    };
}

function enhanced(data: EnemyData, talent: Blackboard) {
    const chase = readNamedSkill(data, "2");
    const line = readNamedSkill(data, "3");
    const pursuit = readSkillBlackboard(chase);
    const ray = readSkillBlackboard(line);
    if (value(pursuit, "move_speed") !== 8) {
        throw new TypeError("unsupported hunter spring speed bonus");
    }

    return {
        damageScale: amount(talent, "4.damage_scale"),
        chase: { ...timing(chase), durationTicks: ticks(pursuit, "dog_duration") },
        line: {
            ...timing(line),
            power: amount(ray, "value"),
            intervalTicks: ticks(ray, "interval"),
        },
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, enemyIds[0]);
    const talent = readTalentBlackboard(data);
    const limit = value(talent, "2.max_stack_cnt");
    assertPositiveSafeInteger(limit, "hunter attack speed stack limit");

    if (value(talent, "2.max_valid_stack_cnt") !== limit || value(talent, "1.damage_scale") !== 1) {
        throw new TypeError("unsupported hunter talent configuration");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        epRatio: amount(talent, "1.ep_damage_ratio"),
        speedBonus: amount(talent, "2.attack_speed"),
        limit,
        charge: {
            ...timing(readNamedSkill(data, "1")),
            speedBonus: amount(talent, "3.move_speed"),
            multiplier: amount(talent, "3.atk_scale"),
            durationTicks: ticks(talent, "3.duration"),
        },
        enhanced: id === enemyIds[1] ? enhanced(data, talent) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Enhanced = NonNullable<Parameters["enhanced"]>;

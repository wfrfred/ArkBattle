import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
    assertPositiveNumber,
} from "../../../../core/common/assert.js";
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

export const enemyIds = ["enemy_9037_aceel", "enemy_9037_aceel_2"] as const;

function ratio(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertNonnegativeNumber(amount, key);

    return amount;
}

function hit(board: Blackboard, prefix = "") {
    return {
        multiplier: ratio(board, prefix + "atk_scale"),
        epRatio: ratio(board, prefix + "ep_damage_ratio"),
    };
}

function skill(data: EnemyData, key: string, priority: number) {
    const raw = readNamedSkill(data, key);
    if (
        raw.priority !== priority ||
        raw.spCost !== 0 ||
        (key !== "Discharge" && (raw.cooldown !== 0 || raw.initCooldown !== 0))
    ) {
        throw new TypeError(`unsupported ${key} configuration`);
    }

    return raw;
}

function chain(board: Blackboard, prefix: string, rangeKey: string) {
    const count = value(board, prefix + "chain.max_target");
    assertPositiveSafeInteger(count, "chain target count");

    if (
        value(board, prefix + "selector.stack_per_extra") !== 1 ||
        value(board, prefix + "selector.extra_per_stack") !== 1
    ) {
        throw new TypeError("expected one extra target per Charge stack");
    }

    return {
        count,
        radius: ratio(board, rangeKey),
        attenuation: ratio(board, prefix + "chain.atk_scale"),
    };
}

function enhanced(talent: Blackboard, power: Blackboard) {
    const limit = value(talent, "Charge.max_stack_cnt");
    assertPositiveSafeInteger(limit, "Charge stack limit");
    const interval = value(talent, "Weather.interval");
    assertPositiveNumber(interval, "Weather interval");

    return {
        limit,
        bonus: ratio(talent, "Charge.atk"),
        attack: chain(talent, "Charge.attack@", "Passive.attack@projectile_range"),
        power: chain(power, "", "projectile_range"),
        weather: { ...hit(talent, "Weather."), intervalTicks: secondsToTicks(interval) },
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const shield = readSkillBlackboard(skill(data, "ShieldGen", 99));
    const power = readSkillBlackboard(skill(data, "PowerAtk", 90));
    const discharge = skill(data, "Discharge", 80);
    const board = readSkillBlackboard(discharge);
    const reduction = ratio(shield, "damage_resistance");
    if (reduction > 1) {
        throw new RangeError("ShieldGen reduction exceeds 1");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        reduction,
        damageScale: ratio(shield, "damage_scale"),
        normal: hit(talent, "Passive.attack@"),
        power: hit(power),
        discharge: {
            ...hit(board),
            radius: ratio(board, "range_radius"),
            initialTicks: secondsToTicks(numeric(discharge, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(discharge, "cooldown")),
        },
        enhanced: id === enemyIds[1] ? enhanced(talent, power) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Enhanced = NonNullable<Parameters["enhanced"]>;

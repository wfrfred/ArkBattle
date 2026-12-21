import {
    assert,
    assertPositiveNumber,
    assertPositiveSafeInteger,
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
import type { Lookup } from "../../common/summon.js";
import * as binding from "../binding-cocoon/parameters.js";
import { create as createBinding } from "../binding-cocoon/unit.js";

export const enemyIds = ["enemy_9035_acspider", "enemy_9035_acspider_2"] as const;

function limits(board: Blackboard, prefix: string) {
    const perSide = value(board, prefix + "max_target");
    const total = value(board, prefix + "batch_max_target");
    assertPositiveSafeInteger(perSide, "per-side target limit");
    assertPositiveSafeInteger(total, "total target limit");

    return { perSide, total };
}

function skill(data: EnemyData, name: string, priority: number) {
    const raw = readNamedSkill(data, name);
    assert(raw.priority === priority && raw.spCost === 0, "unsupported " + name, TypeError);

    return {
        board: readSkillBlackboard(raw),
        initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
    };
}

function positive(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveNumber(amount, key);

    return amount;
}

function enhanced(data: EnemyData, talent: Blackboard) {
    const { board, initialTicks, cooldownTicks } = skill(data, "AcidRain", 99);

    return {
        poison: {
            power: positive(talent, "Poison.attack@damage"),
            durationTicks: secondsToTicks(positive(talent, "Poison.attack@duration")),
        },
        rain: {
            initialTicks,
            cooldownTicks,
            intervalTicks: secondsToTicks(positive(board, "interval")),
            power: positive(board, "damage"),
            durationTicks: secondsToTicks(positive(board, "duration")),
            speed: value(board, "attack_speed"),
        },
    };
}

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const { board, initialTicks, cooldownTicks } = skill(data, "Net", 0);
    const child = board.find((entry) => entry.key === "enemy_key")?.valueStr;
    assert(child === binding.enemyId, "expected binding cocoon", TypeError);
    const ratio = positive(talent, "Evade.hp_ratio");
    assert(ratio <= 1, "invalid Evade threshold", RangeError);

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        normal: limits(talent, "Passive.attack@"),
        evade: {
            ratio,
            chance: value(talent, "Evade.prob"),
            durationTicks: secondsToTicks(positive(talent, "Evade.duration")),
        },
        net: {
            ...limits(board, ""),
            initialTicks,
            cooldownTicks,
            child: createBinding(binding.resolve(lookup(binding.enemyId))),
        },
        enhanced: id === enemyIds[1] ? enhanced(data, talent) : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Enhanced = NonNullable<Parameters["enhanced"]>;

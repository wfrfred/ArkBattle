import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { nonemptyString } from "../../../../data/json.js";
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
import { enemyId as yokai } from "../../initial/yokai/parameters.js";
import * as missile from "../armor-missile/parameters.js";

export const enemyIds = ["enemy_9013_acstmk", "enemy_9013_acstmk_2"] as const;

function ratio(board: Blackboard, key: string) {
    const amount = value(board, key);
    if (amount < 0 || amount > 1) {
        throw new RangeError(`invalid ${key} ratio`);
    }

    return amount;
}

function skill<Id extends "1" | "2" | "3">(data: EnemyData, id: Id) {
    const priority = id === "1" ? 1 : 0;
    const raw = readNamedSkill(data, id);
    if (raw.priority !== priority || raw.spCost !== 0) {
        throw new TypeError(`unsupported armor skill ${id}`);
    }

    return {
        raw,
        timing: {
            id,
            initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
        },
    };
}

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, enemyIds[0]);
    const talent = readTalentBlackboard(data);
    const swarm = skill(data, "2");
    const board = readSkillBlackboard(swarm.raw);
    if (board.find((entry) => entry.key === "enemy_key")?.valueStr !== yokai) {
        throw new TypeError("expected armor to summon Yokai");
    }

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        threshold: ratio(talent, "1.hp_ratio"),
        reduction: ratio(talent, "1.damage_scale"),
        missile: missile.resolve(lookup(missile.enemyId)),
        barrage: skill(data, "1").timing,
        swarm: {
            ...swarm.timing,
            branch: nonemptyString(
                board.find((entry) => entry.key === "branch_id")?.valueStr,
                "branch_id",
            ),
            damageRatio: ratio(board, "hp_ratio"),
        },
        revive: id === enemyIds[1] ? skill(data, "3").timing : null,
    };
}

export type Parameters = ReturnType<typeof resolve>;

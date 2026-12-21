import {
    assertNonnegativeNumber,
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
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const ensembleId = "enemy_9026_acltm";

export const enemyIds = ["enemy_9025_aclts", ensembleId] as const;

export const auraSpeed = 20;

function readEnsemble(data: EnemyData, board: Blackboard) {
    const { strike } = readChargedStrike(data, "Sk1");
    if (
        strike.initialTicks !== 0 ||
        strike.cooldownTicks !== 0 ||
        value(board, "Aura.base_attack_speed") !== auraSpeed ||
        value(board, "Aura.attack_speed_per_stack") !== 0
    ) {
        throw new TypeError("unsupported ensemble cooldown or aura");
    }

    return strike;
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const hpRatio = value(board, "Bleeding.hp_ratio");
    const intervalTicks = secondsToTicks(value(board, "Bleeding.interval"));
    const capacity = numeric(data.attributes, "blockCnt");
    assertNonnegativeNumber(hpRatio, "Bleeding.hp_ratio");
    assertPositiveSafeInteger(intervalTicks, "Bleeding.interval ticks");
    assertPositiveSafeInteger(capacity, "blockCnt");

    const base = {
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        massLevel: readMassLevel(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        radius: numeric(data.fields, "rangeRadius"),
        capacity,
        hpRatio,
        intervalTicks,
    };
    const applyWay = data.fields.applyWay;
    if (id === ensembleId && applyWay === "RANGED") {
        return { ...base, id, applyWay, skill: readEnsemble(data, board) } as const;
    }
    if (id !== ensembleId && applyWay === "MELEE") {
        return { ...base, id, applyWay, skill: null } as const;
    }

    throw new TypeError(`unsupported attack for ${id}`);
}

export type Parameters = ReturnType<typeof resolve>;

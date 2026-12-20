import { assert } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { nonemptyString } from "../../../../data/json.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { summon, type Lookup } from "../../common/summon.js";
import * as collector from "../nucleus-collector/parameters.js";
import { create as createCollector } from "../nucleus-collector/unit.js";
import * as predator from "../seaborn-predator/parameters.js";
import { create as createPredator } from "../seaborn-predator/unit.js";
import * as depositor from "./summons/parameters.js";
import { create as createDepositor } from "./summons/unit.js";

export const enemyId = "enemy_1437_dsfull";

export const iridescentId = "enemy_1437_dsfull_2";

export const enemyIds = [enemyId, iridescentId] as const;

function probability(p: number) {
    assert(p >= 0 && p <= 1, "invalid offspring probability", RangeError);

    return p;
}

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    const board = readTalentBlackboard(data);
    const candidate = (key: string) =>
        lookup(nonemptyString(board.find((entry) => entry.key === key)?.valueStr, key));
    const first = candidate("0.enemy_1");
    const second = candidate("0.enemy_2");
    const third = candidate("0.enemy_3");
    assert(value(board, "0.cnt") === 1, "expected one offspring", TypeError);

    return {
        id,
        shellChance: probability(value(board, "0.prob1")),
        collectorChance: probability(value(board, "0.prob2")),
        speedBonus: value(board, "0.move_speed"),
        depositor: summon(first, createDepositor(depositor.resolve(first)), "WAVE"),
        collector: summon(second, createCollector(collector.resolve(second, lookup)), "WAVE"),
        predator: summon(third, createPredator(predator.resolve(third)), "WAVE"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

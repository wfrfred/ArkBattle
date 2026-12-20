import { assert, assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
    numeric,
    readSingleSkill,
    readSkillBlackboard,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { summon, type Lookup, type Summon } from "../../common/summon.js";
import { create } from "./unit.js";

export const enemyId = "enemy_1436_dsdivi";

export const iridescentId = "enemy_1436_dsdivi_2";

export const enemyIds = [enemyId, iridescentId] as const;

function body(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    return {
        id,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export interface Division {
    readonly child: Summon;
    readonly radius: number;
    readonly threshold: number;
}

export type Parameters = ReturnType<typeof body> & { readonly division: Division | null };

export function resolve(data: EnemyData, lookup: Lookup): Parameters {
    const parent = body(data);
    const skill = readSkillBlackboard(readSingleSkill(data, "0"));
    const enemy = skill.find((entry) => entry.key === "enemy_key")?.valueStr;
    assert(enemy === parent.id, "split requires a child of the same type", TypeError);
    const child = lookup(enemy);
    const radius = value(skill, "offset_bound");
    const threshold = value(readTalentBlackboard(data), "0.hp_ratio");
    assertNonnegativeNumber(radius, "offset_bound");
    assert(threshold > 0 && threshold <= 1, "invalid split threshold", RangeError);
    // The split mark precedes CopyHealth. The newborn cannot listen for a second split.
    const offspring = summon(child, create({ ...body(child), division: null }), "WAVE");

    return { ...parent, division: { child: offspring, radius, threshold } };
}

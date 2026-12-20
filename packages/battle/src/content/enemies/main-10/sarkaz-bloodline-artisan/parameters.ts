import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    readEnemyId,
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readWalkingSpeed,
    readMassLevel,
    readTalentBlackboard,
    numeric,
    readSpData,
    readSingleSkill,
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readRebirth } from "../../mechanics/bloodline/spawn.js";

export const enemyId = "enemy_1223_dmech";

export const advancedId = "enemy_1223_dmech_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const sp = readSpData(data);
    const charge = readSingleSkill(data, "charge_gunctrl");
    if (sp.spType !== "INCREASE_WITH_TIME" || charge.spCost !== sp.maxSp) {
        throw new TypeError("unsupported charge_gunctrl SP");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readRebirth(board, "deathrattle", lookup),
        initial: numeric(sp, "initSp"),
        capacity: numeric(sp, "maxSp"),
        increment: numeric(sp, "increment"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

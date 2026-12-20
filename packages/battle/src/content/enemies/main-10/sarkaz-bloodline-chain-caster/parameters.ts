import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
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
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readRebirth } from "../../mechanics/bloodline/spawn.js";

export const enemyId = "enemy_1225_dkmage";

export const advancedId = "enemy_1225_dkmage_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const maxTargets = value(board, "epdamage.attack@max_target");
    assertPositiveSafeInteger(maxTargets, "chain targets");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readRebirth(board, "deathrattle", lookup),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        maxTargets,
        jumpRadius: value(board, "epdamage.attack@projectile_range"),
        jumpMultiplier: value(board, "epdamage.attack@chain.atk_scale"),
        elementRatio: value(board, "epdamage.attack@ep_damage_ratio"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

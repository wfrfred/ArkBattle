import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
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
import { summon, type Lookup } from "../../common/summon.js";
import * as caster from "../tide-caster/parameters.js";
import { create as createCaster } from "../tide-caster/unit.js";

export const enemyId = "enemy_1162_magmot";

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    if (board.find((entry) => entry.key === "DeathRattle.enemy_key")?.valueStr !== caster.enemyId) {
        throw new TypeError("unsupported caster-speedboat summon");
    }

    const erosionRatio = value(board, "EpDamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(erosionRatio, "EpDamage.attack@ep_damage_ratio");
    const casterData = lookup(caster.enemyId);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        erosionRatio,
        caster: summon(casterData, createCaster(caster.resolve(casterData)), "WAVE"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

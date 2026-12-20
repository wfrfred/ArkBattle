import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1361_dthrow";

export const advancedId = "enemy_1361_dthrow_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readRebirth(board, "Attack", lookup),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        delayTicks: secondsToTicks(value(board, "Attack.attack@projectile_delay_time")),
        radius: value(board, "Attack.attack@projectile_radius"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

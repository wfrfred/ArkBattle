import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    numeric,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_10098_crhro";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        rebornTicks: secondsToTicks(value(board, "reborn.duration")),
        epDamageRatio: value(board, "inside.attack@ep_damage_ratio"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

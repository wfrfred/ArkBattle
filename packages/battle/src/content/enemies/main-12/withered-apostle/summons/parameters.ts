import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { EnemyData } from "../../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
} from "../../../common/parameters.js";

export const enemyId = "enemy_1269_nhfly";

export const attackFrames = 11;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readFlyingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        attackSpeed: numeric(data.attributes, "attackSpeed", 100),
        baseAttackTime: numeric(data.attributes, "baseAttackTime", attackFrames / TICKS_PER_SECOND),
    };
}

export type Parameters = ReturnType<typeof resolve>;

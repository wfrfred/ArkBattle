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
} from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readAmber } from "../../mechanics/bloodline/spawn.js";

export const enemyId = "enemy_1360_dfello";

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readAmber(board, lookup),
        baseScale: value(board, "DamageUp.add_on"),
        blockScale: value(board, "DamageUp.scale_ratio"),
        healScale: value(board, "vampire.heal_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

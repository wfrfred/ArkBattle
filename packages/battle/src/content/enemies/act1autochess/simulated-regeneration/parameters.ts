import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";
import { readProp } from "../../mechanics/rebirth.js";

export const enemyId = "enemy_9010_acpupp";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const blocks = value(readTalentBlackboard(data), "Aura.max_damage_block_cnt");
    assertPositiveSafeInteger(blocks, "max_damage_block_cnt");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        prop: readProp(data),
        blocks,
    };
}

export type Parameters = ReturnType<typeof resolve>;

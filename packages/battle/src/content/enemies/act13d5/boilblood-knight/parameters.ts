import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1103_wdkght_2";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const talent = readTalentBlackboard(data);
    const threshold = value(talent, "enhance.max_stack_cnt");
    assertPositiveSafeInteger(threshold, "threshold");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        attackBonus: value(talent, "enhance.atk"),
        speedBonus: value(talent, "enhance.attack_speed"),
        threshold,
    };
}

export type Parameters = ReturnType<typeof resolve>;

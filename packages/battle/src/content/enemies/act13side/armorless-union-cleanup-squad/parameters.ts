import { assertNonnegativeNumber } from "../../../../core/common/assert.js";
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
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_1183_mlasrt";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const { board, strike } = readChargedStrike(data, "PowerAttack");

    const erosion = value(readTalentBlackboard(data), "EpDamage.attack@ep_damage_ratio");
    const powerErosion = value(board, "ep_damage_ratio");
    const scale = value(board, "atk_scale");
    assertNonnegativeNumber(erosion, "EpDamage.attack@ep_damage_ratio");
    assertNonnegativeNumber(powerErosion, "PowerAttack ep_damage_ratio");
    assertNonnegativeNumber(scale, "PowerAttack atk_scale");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        strike,
        erosion,
        powerErosion,
        scale,
    };
}

export type Parameters = ReturnType<typeof resolve>;

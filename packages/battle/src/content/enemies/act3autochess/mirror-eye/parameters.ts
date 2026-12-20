import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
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
import { readRefractionResistance } from "../../mechanics/refraction.js";

export const enemyId = "enemy_9039_acrefm";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const attackSpeed = value(board, "refracting.attack_speed");
    const duration = value(board, "refracting.duration");
    assertNonnegativeNumber(-attackSpeed, "mirror-eye attack speed reduction");
    assertPositiveNumber(duration, "refracting.duration");

    return {
        id,
        ...readBaseParameters(data),
        refractionResistance: readRefractionResistance(board),
        countermeasure: { attackSpeed, durationTicks: secondsToTicks(duration) },
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
    };
}

export type Parameters = ReturnType<typeof resolve>;

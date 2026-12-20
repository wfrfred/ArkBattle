import {
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readEnemyId,
    readTalentBlackboard,
    readBaseParameters,
    readActionAttributes,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_2052_smgia";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const { board, strike } = readChargedStrike(data, "StunAttack");
    const talent = readTalentBlackboard(data);
    const stunTicks = secondsToTicks(value(board, "stun"));
    const weakTicks = secondsToTicks(value(talent, "Weak.weak[limit]"));
    const ratio = value(talent, "Weak.damage_scale") - 1;
    assertPositiveSafeInteger(stunTicks, "stun ticks");
    assertPositiveSafeInteger(weakTicks, "fragile ticks");
    assertNonnegativeNumber(ratio, "fragile ratio");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        strike,
        stunTicks,
        weakTicks,
        ratio,
    };
}

export type Parameters = ReturnType<typeof resolve>;

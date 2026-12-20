import {
    assertPositiveSafeInteger,
    assertNonnegativeNumber,
} from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_10067_ftsjc";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);

    const talent = readTalentBlackboard(data);
    if (talent.find((entry) => entry.key === "pow.attack@range_id")?.valueStr !== "x-4") {
        throw new TypeError("expected x-4 splash");
    }

    const chargeTicks = secondsToTicks(value(talent, "pow.time"));
    const maxBonus = value(talent, "pow.add_max_atk");
    const firstBurn = value(talent, "pow.attack@ep_damage_ratio");
    const burn = value(talent, "pow.attack@ep_damage_ratio_normal");
    assertNonnegativeNumber(maxBonus, "maxBonus");
    assertNonnegativeNumber(firstBurn, "firstBurn");
    assertNonnegativeNumber(burn, "burn");
    assertPositiveSafeInteger(chargeTicks, "chargeTicks");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        chargeTicks,
        maxBonus,
        firstBurn,
        burn,
    };
}

export type Parameters = ReturnType<typeof resolve>;

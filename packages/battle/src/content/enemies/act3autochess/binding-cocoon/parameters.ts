import { assertNonnegativeNumber, assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9036_acweb";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const { teleportImmune, ...attributes } = data.attributes;
    if (teleportImmune !== true || readWalkingSpeed(data) !== 0) {
        throw new TypeError("expected an immobile, teleport-immune binding cocoon");
    }

    const board = readTalentBlackboard(data);
    const duration = value(board, "Bundling.duration");
    const hpRatio = value(board, "Bundling.hp_ratio");
    assertPositiveNumber(duration, "Bundling.duration");
    assertNonnegativeNumber(hpRatio, "Bundling.hp_ratio");

    return {
        id,
        ...readBaseParameters({ ...data, attributes }),
        massLevel: readMassLevel(attributes),
        durationTicks: secondsToTicks(duration),
        hpRatio,
        extraTaunt: value(board, "Bundling.taunt_level"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

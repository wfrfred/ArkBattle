import { value } from "../../../../data/blackboard.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyId = "enemy_1385_winbom";

export const advancedId = "enemy_1385_winbom_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    if (value(board, "Boom.attack@times") !== 3) {
        throw new RangeError("expected three Flame hits");
    }

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        coldTicks: secondsToTicks(value(board, "Boom.freeze")),
        blastScale: value(board, "Boom.atk_scale"),
        durationTicks: secondsToTicks(value(board, "Boom.attack@cooldown")),
        disarmTicks: secondsToTicks(value(board, "Boom.attack@attack_cd")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

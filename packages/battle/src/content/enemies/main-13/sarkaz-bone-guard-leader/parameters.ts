import { secondsToTicks } from "../../../../core/tick.js";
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

export const enemyId = "enemy_1363_spnshd_2";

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
        speedPenalty: value(board, "Summon.attack_speed"),
        durationTicks: secondsToTicks(value(board, "Summon.duration")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

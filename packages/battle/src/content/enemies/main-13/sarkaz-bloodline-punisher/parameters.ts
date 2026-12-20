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
import { readRebirth } from "../../mechanics/bloodline/spawn.js";
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const enemyId = "enemy_1362_dfat";

export const advancedId = "enemy_1362_dfat_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const { strike, board: skill } = readChargedStrike(data, "StunAttack");

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rebirth: readRebirth(board, "Attack", lookup),
        strike,
        stunTicks: secondsToTicks(value(skill, "stun")),
    };
}

export type Parameters = ReturnType<typeof resolve>;

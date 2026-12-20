import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    numeric,
    readActionAttributes,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_1050_lslime";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        ...readActionAttributes(data.attributes),
        rangeRadius: numeric(data.fields, "rangeRadius"),
        threshold: value(board, "selfbuff.hp_ratio"),
        speedBonus: value(board, "selfbuff.attack_speed"),
        burn: {
            intervalTicks: secondsToTicks(value(board, "dot.interval")),
            durationTicks: secondsToTicks(value(board, "dot.duration")),
            power: value(board, "dot.damage"),
        },
        eruption: {
            intervalTicks: secondsToTicks(value(board, "rangedamage.interval")),
            power: value(board, "rangedamage.attack@damage"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

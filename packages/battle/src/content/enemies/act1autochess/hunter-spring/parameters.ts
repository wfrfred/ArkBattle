import { assertPositiveNumber, assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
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
import { readChargedStrike } from "../../mechanics/charged-strike.js";

export const enemyIds = ["enemy_9018_actrpa", "enemy_9019_actrpb", "enemy_9020_actrpc"] as const;

function positive(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveNumber(amount, key);

    return amount;
}

function shield(data: EnemyData, id: (typeof enemyIds)[number], talent: Blackboard) {
    if (id === enemyIds[0]) {
        return {
            type: "ARTS" as const,
            ratio: positive(talent, "1.shield_ratio"),
            scale: positive(talent, "1.damage_scale"),
            counter: positive(talent, "1.atk_scale"),
            erosion: positive(talent, "1.ep_damage_ratio"),
        };
    }

    const { board, strike } = readChargedStrike(data, "1");
    if (id === enemyIds[1]) {
        const hits = value(board, "times");
        assertPositiveSafeInteger(hits, "times");

        return {
            type: "ELEMENTAL" as const,
            scale: positive(talent, "1.damage_scale"),
            strike,
            hits,
            erosion: positive(board, "ep_damage_ratio"),
        };
    }

    const charges = value(talent, "1.block_damage_max_times");
    assertPositiveSafeInteger(charges, "block_damage_max_times");

    return {
        type: "COUNT" as const,
        charges,
        strike,
        multiplier: positive(board, "atk_scale"),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        radius: numeric(data.fields, "rangeRadius"),
        regenerateTicks: secondsToTicks(positive(talent, "1.regenerate_duration")),
        shield: shield(data, id, talent),
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Shield = Parameters["shield"];

import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readFlyingSpeed,
    readMassLevel,
    readTalentBlackboard,
} from "../../common/parameters.js";

export const enemyIds = ["enemy_10028_vtswd", "enemy_10029_vtshld", "enemy_10030_vtwand"] as const;

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, enemyIds);
    assertPrefab(data.fields, id);

    if (readFlyingSpeed(data) !== 0 || data.fields.applyWay !== "NONE") {
        throw new TypeError("expected stationary Londinium equipment");
    }

    const board = readTalentBlackboard(data);

    function positive(key: string) {
        const amount = value(board, key);
        assertPositiveNumber(amount, key);

        return amount;
    }

    const common = {
        ...readBaseParameters(data),
        massLevel: readMassLevel(data.attributes),
        barrier: positive("1.dynamic"),
        trembleScale: positive("1.damage_scale"),
    };

    switch (id) {
        case "enemy_10028_vtswd":
            return {
                ...common,
                id,
                enemyAttack: positive("1.atk"),
                operatorAttack: positive("2.atk"),
            } as const;

        case "enemy_10029_vtshld": {
            const reduction = positive("1.damage_resistance");
            if (reduction > 1) {
                throw new RangeError("invalid vest damage resistance");
            }

            return {
                ...common,
                id,
                reduction,
                operatorDefense: positive("2.def"),
            } as const;
        }

        case "enemy_10030_vtwand":
            return {
                ...common,
                id,
                disarmTicks: secondsToTicks(positive("1.disarmed_duration")),
                trembleTicks: secondsToTicks(positive("2.not_combat")),
                power: positive("2.value"),
                windowTicks: secondsToTicks(positive("2.work_time")),
            } as const;
    }
}

export type Parameters = ReturnType<typeof resolve>;

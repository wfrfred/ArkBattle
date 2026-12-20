import { assertPositiveNumber } from "../../../../core/common/assert.js";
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
    readSingleSkill,
    readSkillBlackboard,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_2124_dyjsfg";

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const skill = readSingleSkill(data, "CombatAoe");
    const combat = readSkillBlackboard(skill);
    const durationFactor = 1 + value(board, "Huge.one_minus_status_resistance");
    assertPositiveNumber(durationFactor, "Ju Beast status duration factor");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        durationFactor,
        stationaryReduction: value(
            board,
            "Huge.enemy_dyjsfg_low_damage_resistance.damage_resistance",
        ),
        movingReduction: value(board, "Huge.enemy_dyjsfg_high_damage_resistance.damage_resistance"),
        trample: {
            intervalTicks: secondsToTicks(value(board, "Trample.interval")),
            radius: value(board, "Trample.range_radius"),
            scale: value(board, "Trample.atk_scale"),
        },
        combat: {
            cooldownTicks: secondsToTicks(numeric(skill, "cooldown")),
            radius: value(combat, "range_radius"),
            scale: value(combat, "combat_atk_scale"),
        },
        overload: {
            speedFactor: value(board, "Overload.move_speed"),
            volume: value(board, "Overload.block_volume"),
            attackBonus: value(board, "Overload.atk"),
        },
        departureScale: value(board, "OutOfControll.atk_scale"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

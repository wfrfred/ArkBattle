import { assertPositiveNumber } from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { artsHitCount } from "../../../common/effects/hit-count.js";
import { readEnemyId, numeric, readTalentBlackboard } from "../../common/parameters.js";
import type { Lookup } from "../../common/summon.js";
import { readWaregeist } from "../../mechanics/waregeist/body.js";

export const enemyId = "enemy_1203_sfhu";

export const advancedId = "enemy_1203_sfhu_2";

export const enemyIds = [enemyId, advancedId] as const;

export function resolve(data: EnemyData, lookup: Lookup) {
    const id = readEnemyId(data.id, enemyIds);
    const parameters = readWaregeist(
        data,
        lookup,
        id === enemyId ? "enemy_1204_msfhu" : "enemy_1204_msfhu_2",
        artsHitCount,
    );
    const board = readTalentBlackboard(data);
    const duration = value(board, "DeadBoom.duration");
    const interval = value(board, "DeadBoom.interval");
    assertPositiveNumber(duration, "DeadBoom duration");
    assertPositiveNumber(interval, "DeadBoom interval");

    return {
        ...parameters,
        rangeRadius: numeric(data.fields, "rangeRadius"),
        durationTicks: secondsToTicks(duration),
        intervalTicks: secondsToTicks(interval),
        attackSpeedDown: value(board, "DeadBoom.attack_speed"),
        attackSpeedStep: value(board, "DeadBoom.attack_speed_add"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

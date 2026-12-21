import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
    assertSafeInteger,
} from "../../../../core/common/assert.js";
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
    readNamedSkill,
    readSkillBlackboard,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";

export const enemyId = "enemy_9033_acdeer";

function count(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertPositiveSafeInteger(amount, key);

    return amount;
}

function skill<Id extends "Doom" | "Lasso">(data: EnemyData, id: Id) {
    const raw = readNamedSkill(data, id);
    if (raw.priority !== 0 || raw.spCost !== 0) {
        throw new TypeError(`unsupported ${id} priority or SP cost`);
    }

    const board = readSkillBlackboard(raw);
    const multiplier = value(board, "atk_scale");
    assertNonnegativeNumber(multiplier, "atk_scale");

    return {
        board,
        parameters: {
            id,
            multiplier,
            initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
        },
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const talent = readTalentBlackboard(data);
    const lasso = skill(data, "Lasso");
    const doom = skill(data, "Doom");
    const duration = value(lasso.board, "projectile_life_time");
    const delta = value(doom.board, "value");
    assertPositiveNumber(duration, "Lasso projectile lifetime");
    assertSafeInteger(delta, "Doom life point change");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        shelterRatio: value(talent, "Madness.damage_resistance"),
        columns: count(talent, "Madness.attack@max_cnt"),
        madColumns: count(talent, "Madness.enemy_smdeer_mad[attack].max_cnt"),
        lasso: {
            ...lasso.parameters,
            durationTicks: secondsToTicks(duration),
            targets: count(lasso.board, "max_target"),
            madTargets: count(talent, "Madness.enemy_smdeer_mad[skill].max_target"),
        },
        doom: { ...doom.parameters, delta },
    };
}

export type Parameters = ReturnType<typeof resolve>;

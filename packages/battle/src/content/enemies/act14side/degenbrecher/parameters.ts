import { assertPositiveNumber } from "../../../../core/common/assert.js";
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

export const enemyId = "enemy_1525_blkswb";

function positive(board: Blackboard, key: string) {
    const number = value(board, key);
    assertPositiveNumber(number, key);

    return number;
}

function skill(data: EnemyData, id: string) {
    const raw = readNamedSkill(data, id);
    if (raw.spCost !== 0 || raw.priority !== 0) {
        throw new TypeError(`unsupported ${id} configuration`);
    }

    const board = readSkillBlackboard(raw);

    return {
        id,
        initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
        cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
        scale: positive(board, "atk_scale"),
        board,
    };
}

function mode(data: EnemyData, board: Blackboard, reborn: boolean) {
    const suffix = reborn ? "2" : "";
    const marker = reborn ? "[reborn]" : "";

    const { board: blinkBoard, ...blink } = skill(data, `Blink${suffix}`);
    const { board: circleBoard, ...circle } = skill(data, `CircleAttack${suffix}`);

    return {
        reborn,
        blink: { ...blink, hits: reborn ? 2 : 1, distance: positive(blinkBoard, "dist") },
        circle: { ...circle, radius: positive(circleBoard, "range_radius") },
        attackBonus: value(board, `AtkUp.enemy_blkswb_t_1${marker}.atk`),
        penetration: value(board, `DefPenetrate.enemy_blkswb_t_2${marker}.def_penetrate`),
    };
}

export type Mode = ReturnType<typeof mode>;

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
        first: mode(data, board, false),
        second: mode(data, board, true),
        rebirthTicks: secondsToTicks(positive(board, "Reborn.duration")),
        invincibleTicks: secondsToTicks(positive(board, "Reborn.invincible")),
        threshold: positive(board, "ClearSp.hp_ratio"),
        disarmTicks: secondsToTicks(positive(board, "ClearSp.duration")),
        disarmRadius: positive(board, "ClearSp.range_radius"),
    };
}

export type Parameters = ReturnType<typeof resolve>;

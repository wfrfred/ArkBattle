import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertSafeInteger,
} from "../../../../core/common/assert.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { nonemptyString } from "../../../../data/json.js";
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

export const enemyId = "enemy_1521_dslily";

function ratio(board: Blackboard, key: string) {
    const amount = value(board, key);
    assertNonnegativeNumber(amount, key);

    return amount;
}

function skill(data: EnemyData, id: string) {
    const raw = readNamedSkill(data, id);
    if (raw.priority !== 0 || raw.spCost !== 0) {
        throw new TypeError(`unsupported ${id} priority or SP cost`);
    }

    return {
        board: readSkillBlackboard(raw),
        timing: {
            id,
            initialTicks: secondsToTicks(numeric(raw, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(raw, "cooldown")),
        },
    };
}

function skills(data: EnemyData, suffix: "" | "G1" | "G2", count: number) {
    const tide = skill(data, `Tidewater${suffix}`);
    const rock = skill(data, `Rockfall${suffix}`);
    const summon = skill(data, `SummonTentac${suffix}`);
    const branch = summon.board.find((entry) => entry.key === "branch_id");
    if (value(rock.board, "ep_damage_ratio") !== 0) {
        throw new TypeError("unexpected Rockfall elemental damage");
    }

    return [
        {
            ...tide.timing,
            kind: "Tidewater",
            multiplier: ratio(tide.board, "atk_scale"),
            epRatio: ratio(tide.board, "ep_damage_ratio"),
        },
        { ...rock.timing, kind: "Rockfall", multiplier: ratio(rock.board, "atk_scale"), count },
        {
            ...summon.timing,
            kind: "SummonTentac",
            branch: nonemptyString(branch?.valueStr, "SummonTentac branch_id"),
        },
    ] as const;
}

function growth(board: Blackboard, times: 1 | 2) {
    const interval = value(board, `growup${times}.interval`);
    assertPositiveNumber(interval, "growth interval");

    return {
        ticks: secondsToTicks(interval),
        lossRatio: times * ratio(board, `growup${times}.hp_ratio`),
        next: times === 1 ? ("G1" as const) : ("G2" as const),
    };
}

export function resolve(data: EnemyData) {
    const id = readEnemyId(data.id, [enemyId]);
    assertPrefab(data.fields, id);
    const board = readTalentBlackboard(data);
    const doom = skill(data, "Doom");
    const delta = value(doom.board, "value");
    assertSafeInteger(delta, "Doom life point change");

    return {
        id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        epRatio: ratio(board, "epdamage.attack@ep_damage_ratio"),
        phases: {
            Default: { attackBonus: 0, growth: growth(board, 1), skills: skills(data, "", 2) },
            G1: {
                attackBonus: ratio(board, "atkup1.atk"),
                growth: growth(board, 2),
                skills: skills(data, "G1", 4),
            },
            G2: {
                attackBonus: ratio(board, "atkup2.atk"),
                growth: null,
                skills: [
                    ...skills(data, "G2", 8),
                    { ...doom.timing, kind: "Doom", delta },
                ] as const,
            },
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type Phase = keyof Parameters["phases"];

export type Skill = Parameters["phases"][Phase]["skills"][number];

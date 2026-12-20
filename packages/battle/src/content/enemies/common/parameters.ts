import {
    assertFiniteNumber,
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import { RANKS, type Rank } from "../../../core/unit/capability/classification/index.js";
import {
    parseBlackboard,
    type Blackboard,
    type BlackboardEntry,
} from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import {
    boolean,
    denseArray,
    nonemptyString,
    record,
    type JsonObject,
} from "../../../data/json.js";
import { parseTags } from "../../common/tags.js";

export function readLifePointLoss(fields: JsonObject): number {
    const loss = fields.lifePointReduce === undefined ? 1 : fields.lifePointReduce;
    assertNonnegativeSafeInteger(loss, "enemy lifePointReduce");

    return loss;
}

export function numeric(source: JsonObject, key: string, fallback?: number): number {
    const value = source[key] ?? fallback;
    assertNonnegativeNumber(value, `enemy ${key}`);

    return value;
}

function rank(value: unknown): Rank {
    for (const rank of RANKS) {
        if (value === rank) {
            return rank;
        }
    }

    throw new TypeError(`unknown enemy rank ${String(value)}`);
}

export function readEnemyId<Id extends string>(value: string, ids: readonly Id[]): Id {
    const id = ids.find((candidate) => candidate === value);
    if (id === undefined) {
        throw new TypeError(`expected enemy ${ids.join(" or ")}, got ${value}`);
    }

    return id;
}

export function assertPrefab(fields: JsonObject, expected: string): void {
    const prefab = nonemptyString(fields.prefabKey, "enemy prefabKey");
    if (prefab !== expected) {
        throw new TypeError(`unsupported enemy prefab ${prefab}`);
    }
}

export type Immunity =
    | "SILENCE"
    | "SLEEP"
    | "STUN"
    | "FROZEN"
    | "LEVITATE"
    | "FEAR"
    | "ATTRACT"
    | "PARALYSIS"
    | "TREMBLE";

function readImmunities(attributes: JsonObject): readonly Immunity[] {
    const immunities: Immunity[] = [];

    for (const [key, value] of Object.entries(attributes)) {
        if (!key.endsWith("Immune") || !boolean(value, `enemy ${key}`)) {
            continue;
        }

        switch (key) {
            case "silenceImmune":
                immunities.push("SILENCE");
                break;

            case "sleepImmune":
                immunities.push("SLEEP");
                break;

            case "stunImmune":
                immunities.push("STUN");
                break;

            case "frozenImmune":
                immunities.push("FROZEN");
                break;

            case "levitateImmune":
                immunities.push("LEVITATE");
                break;

            case "fearedImmune":
                immunities.push("FEAR");
                break;

            case "attractImmune":
                immunities.push("ATTRACT");
                break;

            case "palsyImmune":
                immunities.push("PARALYSIS");
                break;

            case "disarmedCombatImmune":
                immunities.push("TREMBLE");
                break;

            default:
                throw new TypeError(`unsupported enemy immunity ${key}`);
        }
    }

    return immunities;
}

export function readBaseParameters({ fields, attributes }: EnemyData) {
    const maxHp = numeric(attributes, "maxHp");
    const taunt = attributes.tauntLevel ?? 0;
    assertPositiveNumber(maxHp, "enemy maxHp");
    assertFiniteNumber(taunt, "enemy taunt level");

    return {
        maxHp,
        attack: numeric(attributes, "atk"),
        defense: numeric(attributes, "def", 0),
        resistance: numeric(attributes, "magicResistance", 0),
        elementResistance: numeric(attributes, "epResistance", 0),
        damageResistance: numeric(attributes, "epDamageResistance", 0),
        recoverySpeed: numeric(attributes, "hpRecoveryPerSec", 0),
        taunt,
        immunities: readImmunities(attributes),
        filterTags: parseTags(fields.enemyTags ?? []),
        rank: rank(fields.levelType === undefined ? "NORMAL" : fields.levelType),
    };
}

export type BaseParameters = ReturnType<typeof readBaseParameters>;

export function readWalkingSpeed({ fields, attributes }: EnemyData): number {
    if (fields.motion !== undefined && fields.motion !== "WALK") {
        throw new TypeError(`unsupported enemy motion ${JSON.stringify(fields.motion)}`);
    }

    return numeric(attributes, "moveSpeed");
}

export function readFlyingSpeed({ fields, attributes }: EnemyData): number {
    if (fields.motion !== "FLY") {
        throw new TypeError(`unsupported enemy motion ${JSON.stringify(fields.motion)}`);
    }

    return numeric(attributes, "moveSpeed");
}

export function readSingleSkill({ layers }: EnemyData, key: string): JsonObject {
    const layer = [...layers].reverse().find((entry) => entry.skills != null);
    const skills = denseArray(layer?.skills, "enemy skills");
    const skill = record(skills[0], "enemy skill");
    if (skills.length !== 1 || skill.prefabKey !== key) {
        throw new TypeError(`expected a single ${key} skill`);
    }

    return skill;
}

export function readNamedSkill({ layers }: EnemyData, key: string): JsonObject {
    for (const layer of [...layers].reverse()) {
        if (layer.skills == null) {
            continue;
        }

        const matches = denseArray(layer.skills, "enemy skills")
            .map((entry) => record(entry, "enemy skill"))
            .filter((skill) => skill.prefabKey === key);
        if (matches.length > 1) {
            throw new TypeError(`ambiguous enemy skill ${key}`);
        }
        if (matches.length === 1) {
            return matches[0]!;
        }
    }

    throw new TypeError(`missing enemy skill ${key}`);
}

export function readSpData({ layers }: EnemyData): JsonObject {
    const layer = [...layers].reverse().find((entry) => entry.spData != null);

    return record(layer?.spData, "enemy spData");
}

export function readSkillBlackboard(skill: JsonObject): Blackboard {
    return parseBlackboard(skill.blackboard, "enemy skill blackboard", {
        allowEmptyKeys: false,
        allowMissingValueStr: true,
    });
}

export function readTalentBlackboard({ layers }: EnemyData): Blackboard {
    const entries = new Map<string, BlackboardEntry>();

    for (const layer of layers) {
        if (layer.talentBlackboard == null) {
            continue;
        }

        const board = parseBlackboard(layer.talentBlackboard, "enemy talentBlackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: true,
        });

        for (const entry of board) {
            entries.set(entry.key, entry);
        }
    }

    return [...entries.values()];
}

export function readMassLevel(attributes: JsonObject): number {
    const massLevel = numeric(attributes, "massLevel", 0);
    assertNonnegativeSafeInteger(massLevel, "enemy mass level");

    return massLevel;
}

export function readActionAttributes(attributes: JsonObject) {
    const baseAttackTime = numeric(attributes, "baseAttackTime");
    assertPositiveNumber(baseAttackTime, "enemy baseAttackTime");

    return {
        attackSpeed: numeric(attributes, "attackSpeed", 100),
        baseAttackTime,
    };
}

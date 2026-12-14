import {
    assertFiniteNumber,
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../../core/common/assert.js";
import { RANKS, type Rank } from "../../../core/unit/capability/classification/index.js";
import { parseTags } from "../../common/tags.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { boolean, nonemptyString, type JsonObject } from "../../../data/json.js";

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

export function readBaseParameters<Id extends string>(data: EnemyData, ids: readonly Id[]) {
    const { fields, attributes } = data;
    const id = ids.find((candidate) => candidate === data.id);
    if (id === undefined) {
        throw new TypeError(`expected enemy ${ids.join(" or ")}, got ${data.id}`);
    }

    if (nonemptyString(fields.prefabKey, "enemy prefabKey") !== id) {
        throw new TypeError(`unsupported enemy prefab ${String(fields.prefabKey)}`);
    }

    const maxHp = numeric(attributes, "maxHp");
    const taunt = attributes.tauntLevel ?? 0;
    assertPositiveNumber(maxHp, "enemy maxHp");
    assertFiniteNumber(taunt, "enemy taunt level");

    return {
        id,
        maxHp,
        attack: numeric(attributes, "atk"),
        defense: numeric(attributes, "def", 0),
        resistance: numeric(attributes, "magicResistance", 0),
        elementResistance: numeric(attributes, "epResistance", 0),
        damageResistance: numeric(attributes, "epDamageResistance", 0),
        recoverySpeed: numeric(attributes, "hpRecoveryPerSec", 0),
        taunt,
        filterTags: parseTags(fields.enemyTags ?? []),
        rank: rank(fields.levelType === undefined ? "NORMAL" : fields.levelType),
    };
}

export type BaseParameters = ReturnType<typeof readBaseParameters>;

export function assertNoStunImmunity(attributes: JsonObject): void {
    if (boolean(attributes.stunImmune ?? false, "enemy stunImmune")) {
        throw new TypeError("this enemy content does not implement stun immunity");
    }
}

export function readWalkingSpeed({ fields, attributes }: EnemyData): number {
    if (fields.motion !== "WALK") {
        throw new TypeError(`unsupported enemy motion ${String(fields.motion)}`);
    }

    return numeric(attributes, "moveSpeed");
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

import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import type { Recovery, SpDefinition } from "../../../../core/unit/capability/skill/index.js";
import { parseBlackboard, type BlackboardEntry } from "../../../../data/blackboard.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../../../data/json.js";
import { parseRange } from "../../../../data/range.js";
import type { Tables } from "../../../../data/tables.js";
import { unlock, unlocked, type Configuration, type SkillSelection } from "./configuration.js";

export interface SkillSpData {
    readonly spType: unknown;
    readonly initial: number;
    readonly maxCharges: number;
    readonly increment: number;
}

export interface SkillLevel {
    readonly blackboard: readonly BlackboardEntry[];
    readonly spData: SkillSpData;
    readonly cost: number;
    readonly durationType: "NONE" | "AMMO";
    readonly duration: number;
    readonly prefabId: string;
    readonly rangeId: string | null;
}

function number(value: unknown, name: string): number {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new TypeError(`${name} must be a finite number`);
    }

    return value;
}

type RecoveryMode = Exclude<Recovery["type"], "NONE">;

type SpLevel = Pick<SkillLevel, "spData" | "cost">;

function matchesSpType(value: unknown, recovery: RecoveryMode | null): boolean {
    switch (recovery) {
        case "TIME":
            return value === "INCREASE_WITH_TIME" || value === 1;

        case "ACTION":
            return value === "INCREASE_WHEN_ATTACK" || value === 2;

        case "HIT":
            return value === "INCREASE_WHEN_TAKEN_DAMAGE" || value === 4;

        case null:
            return value === "NONE" || value === 8;
    }
}

export function resolveSp(level: SpLevel, recovery: RecoveryMode): SpDefinition;
export function resolveSp(level: SpLevel, recovery: null): null;
export function resolveSp(
    { cost, spData: { spType, initial, maxCharges, increment } }: SpLevel,
    recovery: RecoveryMode | null,
): SpDefinition | null {
    if (!matchesSpType(spType, recovery)) {
        throw new TypeError(
            `skill SP recovery ${String(spType)} does not match ${recovery ?? "no SP"}`,
        );
    }

    if (recovery === null) {
        if (initial !== 0 || cost !== 0 || maxCharges !== 0 || increment !== 0) {
            throw new RangeError("skill without SP requires zero SP values");
        }

        return null;
    }

    assertNonnegativeSafeInteger(initial, "skill initial SP");
    assertPositiveSafeInteger(cost, "skill SP cost");
    assertPositiveSafeInteger(maxCharges, "skill maximum charges");
    const capacity = cost * maxCharges;
    assertPositiveSafeInteger(capacity, "skill SP capacity");

    if (initial > capacity) {
        throw new RangeError("skill initial SP exceeds capacity");
    }

    if (recovery === "TIME") {
        if (increment <= 0) {
            throw new RangeError("skill SP increment must enable its recovery mode");
        }
    } else {
        assertNonnegativeSafeInteger(increment, "skill SP recovery amount");
    }

    return {
        initial,
        capacity,
        recovery: recovery === "TIME" ? { type: "TIME" } : { type: recovery, amount: increment },
        recoverySpeed: { default: recovery === "TIME" ? increment : 0, min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
}

export function parseSkillLevel(value: unknown, level: number): SkillLevel {
    const skill = record(value, "skill record");
    if (typeof skill.skillId !== "string" || skill.skillId.length === 0) {
        throw new TypeError("skill record requires an identity");
    }
    if (
        !Number.isSafeInteger(level) ||
        level <= 0 ||
        !Array.isArray(skill.levels) ||
        !Object.hasOwn(skill.levels, level - 1)
    ) {
        throw new RangeError(`unknown skill level ${level} for ${skill.skillId}`);
    }

    const selected = record(skill.levels[level - 1], "skill level");
    let durationType: SkillLevel["durationType"];

    switch (selected.durationType) {
        case "NONE":
        case 0:
        case undefined:
            durationType = "NONE";
            break;

        case "AMMO":
        case 1:
            durationType = "AMMO";
            break;

        default:
            throw new TypeError("unsupported skill duration mode");
    }

    const sp = record(selected.spData, "skill SP data");
    const spCost = number(sp.spCost, "skill SP cost");
    const duration = number(selected.duration, "skill duration");

    if (durationType === "NONE" && duration < 0 && duration !== -1) {
        throw new RangeError("skill duration must be nonnegative or unlimited");
    }

    const { prefabId, rangeId } = selected;
    if (typeof prefabId !== "string" || prefabId.length === 0) {
        throw new TypeError("skill prefab identity must be a nonempty string");
    }
    if (rangeId !== null && (typeof rangeId !== "string" || rangeId.length === 0)) {
        throw new TypeError("skill range identity must be a nonempty string or null");
    }

    return {
        spData: {
            spType: sp.spType,
            initial: number(sp.initSp, "skill initial SP"),
            maxCharges: number(sp.maxChargeTime, "skill maximum charges"),
            increment: number(sp.increment, "skill SP increment"),
        },
        cost: spCost,
        durationType,
        duration,
        prefabId,
        rangeId,
        blackboard: parseBlackboard(selected.blackboard, "skill blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        }),
    };
}

export function selectSkill(
    character: JsonObject,
    tables: Pick<Tables, "skills" | "ranges">,
    configuration: Configuration & SkillSelection,
) {
    const { skillIndex, skillLevel } = configuration;
    assertNonnegativeSafeInteger(skillIndex, "operator skill index");
    assertPositiveSafeInteger(skillLevel, "operator skill level");

    const selected = denseArray(character.skills, "operator skills")[skillIndex];
    if (selected === undefined) {
        throw new RangeError("selected operator skill is unavailable");
    }

    const slot = record(selected, "selected operator skill");
    if (!unlocked(unlock(slot.unlockCond), configuration)) {
        throw new RangeError("selected operator skill is locked");
    }

    const id = nonemptyString(slot.skillId, "selected skill identity");
    const source = record(tables.skills[id], "skill record");
    if (source.skillId !== id) {
        throw new TypeError("selected skill record does not match the operator skill");
    }

    const common = denseArray(character.allSkillLvlup, "common skill upgrades");
    const mastery = denseArray(slot.levelUpCostCond, "skill mastery upgrades");
    const upgrades = [...common, ...mastery];
    const index = skillLevel - 1;
    if (index > upgrades.length || denseArray(source.levels, "skill levels")[index] === undefined) {
        throw new RangeError("selected skill level exceeds its available upgrades");
    }
    if (
        upgrades.slice(0, index).some((value) => {
            const condition = unlock(record(value, "skill upgrade").unlockCond);

            return !unlocked(condition, configuration);
        })
    ) {
        throw new RangeError("selected skill level requires a higher elite phase or level");
    }

    const { rangeId, ...level } = parseSkillLevel(source, skillLevel);

    return {
        id,
        level: { ...level, range: rangeId === null ? null : parseRange(tables.ranges, rangeId) },
    };
}

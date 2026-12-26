import {
    assertFiniteNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import type {
    Recovery,
    ChargedSpDefinition,
} from "../../../../core/unit/capability/skill/index.js";
import { parseBlackboard, type Blackboard } from "../../../../data/blackboard.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../../../data/json.js";
import { parseRange } from "../../../../data/range.js";
import type { Tables } from "../../../../data/tables.js";
import {
    parseUnlock,
    isUnlocked,
    type Configuration,
    type SkillSelection,
} from "./configuration.js";

export interface SkillSpData {
    readonly spType: unknown;
    readonly initial: number;
    readonly maxCharges: number;
    readonly increment: number;
}

export interface SkillLevel {
    readonly blackboard: Blackboard;
    readonly spData: SkillSpData;
    readonly cost: number;
    readonly duration: number;
    readonly range: readonly TilePosition[] | null;
}

export interface SelectedSkill {
    readonly id: string;
    readonly level: SkillLevel;
}

function number(value: unknown, name: string): number {
    assertFiniteNumber(value, name, TypeError);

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

export function resolveSp(level: SpLevel, recovery: RecoveryMode): ChargedSpDefinition;
export function resolveSp(level: SpLevel, recovery: null): null;
export function resolveSp(
    { cost, spData: { spType, initial, maxCharges, increment } }: SpLevel,
    recovery: RecoveryMode | null,
): ChargedSpDefinition | null {
    if (!matchesSpType(spType, recovery)) {
        throw new TypeError(
            `skill SP recovery ${String(spType)} does not match ${recovery ?? "no SP"}`,
        );
    }

    if (recovery === null) {
        if (
            initial !== 0 ||
            cost !== 0 ||
            (maxCharges !== 0 && maxCharges !== 1) ||
            (increment !== 0 && increment !== 1)
        ) {
            throw new RangeError(
                "skill without SP requires zero initial and cost, and 0/1 placeholders",
            );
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
        cost: { default: cost, min: 1, max: null },
        maxCharges,
        recovery: recovery === "TIME" ? { type: "TIME" } : { type: recovery, amount: increment },
        recoverySpeed: { default: recovery === "TIME" ? increment : 0, min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
}

export function parseSkillLevel(selected: JsonObject, ranges: Tables["ranges"]): SkillLevel {
    switch (selected.durationType) {
        case "NONE":
        case 0:
        case "AMMO":
        case 1:
            break;

        default:
            throw new TypeError("unsupported skill duration mode");
    }

    const sp = record(selected.spData, "skill SP data");
    const spCost = number(sp.spCost, "skill SP cost");
    const duration = number(selected.duration, "skill duration");

    if (duration < 0 && duration !== -1) {
        throw new RangeError("skill duration must be nonnegative or unlimited");
    }

    const { rangeId } = selected;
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
        duration,
        blackboard: parseBlackboard(selected.blackboard, "skill blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        }),
        range: rangeId === null ? null : parseRange(ranges, rangeId),
    };
}

export function selectSkill(
    character: JsonObject,
    tables: Pick<Tables, "skills" | "ranges">,
    configuration: Pick<Configuration, "elite" | "level"> & SkillSelection,
): SelectedSkill {
    const { skillIndex, skillLevel } = configuration;
    assertNonnegativeSafeInteger(skillIndex, "operator skill index");
    assertPositiveSafeInteger(skillLevel, "operator skill level");

    const selected = denseArray(character.skills, "operator skills")[skillIndex];
    if (selected === undefined) {
        throw new RangeError("selected operator skill is unavailable");
    }

    const slot = record(selected, "selected operator skill");
    if (!isUnlocked(parseUnlock(slot.unlockCond), configuration)) {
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
    const selectedLevel = denseArray(source.levels, "skill levels")[index];
    if (index > upgrades.length || selectedLevel === undefined) {
        throw new RangeError("selected skill level exceeds its available upgrades");
    }
    if (
        upgrades.slice(0, index).some((value) => {
            const condition = parseUnlock(record(value, "skill upgrade").unlockCond);

            return !isUnlocked(condition, configuration);
        })
    ) {
        throw new RangeError("selected skill level requires a higher elite phase or level");
    }

    return {
        id,
        level: parseSkillLevel(record(selectedLevel, "skill level"), tables.ranges),
    };
}

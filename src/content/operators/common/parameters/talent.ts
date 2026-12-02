import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { parseBlackboard } from "../../../../data/blackboard.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../../../data/json.js";
import { unlock, unlocked, type Configuration, type Unlock } from "./configuration.js";
import type { Blackboard } from "./blackboard.js";
import type { ModuleStage } from "./module.js";

export interface Talent {
    readonly key: string;
    readonly rangeId: string | null;
    readonly blackboard: Blackboard;
}

function selectCandidate(
    candidates: unknown,
    configuration: Configuration,
): JsonObject | undefined {
    let selected:
        | {
              readonly data: JsonObject;
              readonly condition: Unlock;
              readonly rank: number;
          }
        | undefined;

    for (const value of denseArray(candidates, "talent candidates")) {
        const data = record(value, "talent candidate");
        if (data.validModeIndices != null) {
            continue;
        }

        const rank = data.requiredPotentialRank;
        assertNonnegativeSafeInteger(rank, "talent required potential rank");
        const condition = unlock(data.unlockCondition);
        if (rank > configuration.potential - 1 || !unlocked(condition, configuration)) {
            continue;
        }

        if (
            selected === undefined ||
            condition.elite > selected.condition.elite ||
            (condition.elite === selected.condition.elite &&
                (condition.level > selected.condition.level ||
                    (condition.level === selected.condition.level && rank > selected.rank)))
        ) {
            selected = { data, condition, rank };
        }
    }

    return selected?.data;
}

function readTalent(candidate: JsonObject): Talent {
    return {
        key: nonemptyString(candidate.prefabKey, "talent prefab key"),
        rangeId:
            candidate.rangeId == null ? null : nonemptyString(candidate.rangeId, "talent range"),
        blackboard: parseBlackboard(candidate.blackboard, "talent blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        }),
    };
}

function ordinaryPart(
    value: unknown,
    target: "TRAIT" | "TALENT",
    token = false,
): JsonObject | undefined {
    const part = record(value, "module part");

    return (part.isToken === true) !== token ||
        part.validInGameTag != null ||
        part.validInMapTag != null ||
        (part.target !== target && part.target !== `${target}_DATA_ONLY`)
        ? undefined
        : part;
}

export function selectTalents(
    character: JsonObject,
    configuration: Configuration,
    module: ModuleStage | null,
    token = false,
): readonly Talent[] {
    const slots =
        character.talents === null ? [] : denseArray(character.talents, "operator talents");
    const talents = slots.map((value) =>
        selectCandidate(record(value, "operator talent").candidates, configuration),
    );

    for (const value of module?.parts ?? []) {
        const part = ordinaryPart(value, "TALENT", token);
        if (part === undefined) {
            continue;
        }

        const bundle = record(part.addOrOverrideTalentDataBundle, "module talent bundle");
        const candidate = selectCandidate(bundle.candidates, configuration);
        if (candidate === undefined) {
            continue;
        }

        const index = candidate.talentIndex;
        if (index === -1) {
            const key = nonemptyString(candidate.prefabKey, "talent prefab key");
            const previous = talents.findIndex((item) => item?.prefabKey === key);
            if (previous === -1) {
                talents.push(candidate);
            } else {
                talents[previous] = candidate;
            }
        } else {
            assertNonnegativeSafeInteger(index, "module talent index");

            if (index >= slots.length) {
                throw new RangeError("module talent index is outside the operator talent slots");
            }

            talents[index] = candidate;
        }
    }

    return talents.filter((talent) => talent !== undefined).map(readTalent);
}

export function selectTrait(
    configuration: Configuration,
    module: ModuleStage | null,
    source?: unknown,
): Blackboard {
    const entries = new Map<string, Blackboard[number]>();

    function merge(bundle: JsonObject) {
        const candidate = selectCandidate(bundle.candidates, configuration);
        if (candidate === undefined) {
            return;
        }
        for (const entry of parseBlackboard(candidate.blackboard, "trait blackboard", {
            allowEmptyKeys: false,
            allowMissingValueStr: false,
        })) {
            entries.set(entry.key, entry);
        }
    }

    if (source != null) {
        merge(record(source, "operator trait"));
    }
    for (const value of module?.parts ?? []) {
        const part = ordinaryPart(value, "TRAIT");
        if (part !== undefined) {
            merge(record(part.overrideTraitDataBundle, "module trait bundle"));
        }
    }

    return [...entries.values()];
}

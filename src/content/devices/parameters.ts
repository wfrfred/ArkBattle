import {
    assertNonnegativeNumber,
    assertPositiveNumber,
    assertPositiveSafeInteger,
    assertSafeInteger,
} from "../../core/common/assert.js";
import { record, type JsonObject } from "../../data/json.js";
import { parseGroupTags } from "../common/tags.js";

export interface Configuration {
    readonly characterKey: string;
    readonly level: number;
    readonly phase: "PHASE_0" | "PHASE_1" | "PHASE_2";
    readonly favorPoint: number;
    readonly potentialRank: number;
}

export interface Parameters {
    readonly maxHp: number;
    readonly recoverySpeed: number;
    readonly taunt: number;
    readonly groupTags: readonly string[];
}

function characterPhase(configuration: Configuration, characterValue: unknown): JsonObject {
    const character = record(characterValue, "predefined character record");
    if (!Array.isArray(character.phases)) {
        throw new TypeError("predefined character phases must be an array");
    }

    const phaseIndex = { PHASE_0: 0, PHASE_1: 1, PHASE_2: 2 }[configuration.phase];

    return record(character.phases[phaseIndex], "predefined character phase");
}

export function resolveParameters(
    configuration: Configuration,
    characterValue: unknown,
    characterKey: string,
): Parameters {
    if (configuration.characterKey !== characterKey) {
        throw new TypeError(`expected predefined character ${characterKey}`);
    }

    assertPositiveSafeInteger(configuration.level, "predefined unit level");

    const phase = characterPhase(configuration, characterValue);
    if (phase.characterPrefabKey !== characterKey) {
        throw new TypeError(`predefined character prefab does not match ${characterKey}`);
    }
    if (configuration.potentialRank !== 0 || configuration.favorPoint !== 0) {
        throw new TypeError("predefined unit potential and favor modifiers are not supported");
    }
    if (!Array.isArray(phase.attributesKeyFrames) || phase.attributesKeyFrames.length === 0) {
        throw new TypeError("predefined unit requires attribute keyframes");
    }

    let maxHp: number | undefined;
    let recoverySpeed: number | undefined;
    let taunt: number | undefined;
    let minimumLevel = Infinity;
    let maximumLevel = -Infinity;

    for (const value of phase.attributesKeyFrames) {
        const frame = record(value, "predefined attribute keyframe");
        const attributes = record(frame.data, "predefined keyframe attributes");

        assertPositiveSafeInteger(frame.level, "predefined keyframe level");

        const hp = attributes.maxHp;
        const frameRecoverySpeed = attributes.hpRecoveryPerSec;
        const frameTaunt = attributes.tauntLevel;

        assertPositiveNumber(hp, "predefined maxHp");
        assertNonnegativeNumber(frameRecoverySpeed, "predefined HP recovery speed");
        assertSafeInteger(frameTaunt, "predefined taunt level");

        if (
            (maxHp !== undefined && maxHp !== hp) ||
            (recoverySpeed !== undefined && recoverySpeed !== frameRecoverySpeed) ||
            (taunt !== undefined && taunt !== frameTaunt)
        ) {
            throw new TypeError("varying predefined unit attributes are not supported");
        }

        maxHp = hp;
        recoverySpeed = frameRecoverySpeed;
        taunt = frameTaunt;
        minimumLevel = Math.min(minimumLevel, frame.level);
        maximumLevel = Math.max(maximumLevel, frame.level);
    }

    if (configuration.level < minimumLevel || configuration.level > maximumLevel) {
        throw new RangeError("predefined unit level is outside attribute keyframes");
    }

    return {
        maxHp: maxHp!,
        recoverySpeed: recoverySpeed!,
        taunt: taunt!,
        groupTags: parseGroupTags(characterValue),
    };
}

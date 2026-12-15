import {
    assertFiniteNumber,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { roundToEven } from "../../../../core/common/math.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../../../data/json.js";
import { selectPhase, type Configuration } from "./configuration.js";
import type { TrustFrame } from "./trust.js";

export interface Attributes {
    readonly maxHp: number;
    readonly attack: number;
    readonly defense: number;
    readonly resistance: number;
    readonly recoverySpeed: number;
    readonly attackSpeed: number;
    readonly taunt: number;
    readonly baseAttackTime: number;
    readonly blockCapacity: number;
    readonly cost: number;
    readonly redeployTime: number;
}

type MutableAttributes = { -readonly [K in keyof Attributes]: Attributes[K] };

interface Frame {
    readonly level: number;
    readonly attributes: Attributes;
}

const integerAttributes: ReadonlySet<keyof Attributes> = new Set([
    "maxHp",
    "attack",
    "defense",
    "taunt",
    "blockCapacity",
    "cost",
    "redeployTime",
]);

const potentialAttributes: Readonly<Record<string, keyof Attributes>> = {
    MAX_HP: "maxHp",
    ATK: "attack",
    DEF: "defense",
    MAGIC_RESISTANCE: "resistance",
    ATTACK_SPEED: "attackSpeed",
    COST: "cost",
    RESPAWN_TIME: "redeployTime",
};

function number(value: unknown, name: string): number {
    assertFiniteNumber(value, name);

    return value;
}

function readAttributes(value: unknown): Attributes {
    const data = record(value, "operator attribute data");

    return {
        maxHp: number(data.maxHp, "operator maxHp"),
        attack: number(data.atk, "operator attack"),
        defense: number(data.def, "operator defense"),
        resistance: number(data.magicResistance, "operator resistance"),
        recoverySpeed: number(data.hpRecoveryPerSec, "operator HP recovery speed"),
        attackSpeed: number(data.attackSpeed, "operator attack speed"),
        taunt: number(data.tauntLevel, "operator taunt level"),
        baseAttackTime: number(data.baseAttackTime, "operator base attack time"),
        blockCapacity: number(data.blockCnt, "operator block capacity"),
        cost: number(data.cost, "operator cost"),
        redeployTime: number(data.respawnTime, "operator redeploy time"),
    };
}

function readFrames(value: unknown): readonly Frame[] {
    const frames = denseArray(value, "operator attribute keyframes").map((value) => {
        const frame = record(value, "operator attribute keyframe");
        assertNonnegativeSafeInteger(frame.level, "operator attribute keyframe level");

        return { level: frame.level, attributes: readAttributes(frame.data) };
    });

    if (frames.length === 0) {
        throw new RangeError("operator requires attribute keyframes");
    }
    for (let index = 1; index < frames.length; index++) {
        if (frames[index]!.level <= frames[index - 1]!.level) {
            throw new TypeError("operator attribute keyframes must have increasing levels");
        }
    }

    return frames;
}

function readPotential(value: unknown): Partial<Attributes> {
    const potential = record(value, "operator potential rank");
    if (potential.type === "CUSTOM" && potential.buff === null) {
        return {};
    }
    if (potential.type !== "BUFF") {
        throw new TypeError("unsupported operator potential type");
    }

    const attributes: Partial<MutableAttributes> = {};
    const buff = record(potential.buff, "potential buff");
    const data = record(buff.attributes, "potential buff attributes");

    for (const value of denseArray(data.attributeModifiers, "potential attribute modifiers")) {
        const modifier = record(value, "potential attribute modifier");
        const type = nonemptyString(modifier.attributeType, "potential attribute type");
        const key = Object.hasOwn(potentialAttributes, type)
            ? potentialAttributes[type]
            : undefined;
        if (
            key === undefined ||
            modifier.formulaItem !== "ADDITION" ||
            modifier.loadFromBlackboard !== false ||
            modifier.fetchBaseValueFromSourceEntity !== false
        ) {
            throw new TypeError("unsupported operator potential attribute modifier");
        }

        attributes[key] =
            (attributes[key] ?? 0) + number(modifier.value, "potential attribute addition");
    }

    return attributes;
}

function interpolate(frames: readonly Frame[], level: number): MutableAttributes {
    const first = frames[0];
    const upperIndex = frames.findIndex((frame) => frame.level >= level);
    if (first === undefined || level < first.level || upperIndex < 0) {
        throw new RangeError("operator level is outside attribute keyframes");
    }

    const upper = frames[upperIndex]!;
    const lower = frames[Math.max(0, upperIndex - 1)]!;
    const ratio =
        upper.level === lower.level ? 0 : (level - lower.level) / (upper.level - lower.level);
    const attributes = { ...lower.attributes };

    for (const key of Object.keys(attributes) as (keyof Attributes)[]) {
        const value = attributes[key] + (upper.attributes[key] - attributes[key]) * ratio;

        attributes[key] = integerAttributes.has(key) ? roundToEven(value) : value;
    }

    return attributes;
}

function addAttributes(
    attributes: MutableAttributes,
    addition: Readonly<Partial<Attributes>>,
): void {
    for (const key of Object.keys(addition) as (keyof Attributes)[]) {
        attributes[key] += addition[key]!;
    }
}

export function resolveAttributes(
    character: JsonObject,
    configuration: Pick<Configuration, "elite" | "level" | "potential">,
    trust: TrustFrame,
    moduleAttributes: Readonly<Partial<Attributes>> | null,
): Attributes {
    assertPositiveSafeInteger(configuration.level, "operator level");
    assertPositiveSafeInteger(configuration.potential, "operator potential");

    if (configuration.potential > 6) {
        throw new RangeError("operator configuration is outside its supported range");
    }

    const phase = selectPhase(character, configuration.elite);
    assertPositiveSafeInteger(phase.maxLevel, "operator phase maximum level");

    if (configuration.level > phase.maxLevel) {
        throw new RangeError("operator level exceeds the selected phase maximum");
    }

    const ranks = denseArray(character.potentialRanks, "operator potential ranks");
    const rank = configuration.potential - 1;
    if (rank > ranks.length) {
        throw new RangeError("operator potential exceeds its available ranks");
    }

    const frames = readFrames(phase.attributesKeyFrames);
    const favor = character.favorKeyFrames === null ? null : readFrames(character.favorKeyFrames);
    const potential = ranks.slice(0, rank).map(readPotential);
    const attributes = interpolate(frames, configuration.level);
    if (favor !== null) {
        addAttributes(
            attributes,
            interpolate(favor, Math.min(trust.battlePhase, favor.at(-1)!.level)),
        );
    }

    for (const addition of potential) {
        addAttributes(attributes, addition);
    }

    if (moduleAttributes !== null) {
        addAttributes(attributes, moduleAttributes);
    }

    return attributes;
}

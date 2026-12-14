import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { parseBlackboard } from "../../../../data/blackboard.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";
import type { Tables } from "../../../../data/tables.js";
import { parseUnlock, isUnlocked, type Configuration } from "./configuration.js";
import type { Attributes } from "./attributes.js";
import type { TrustFrame } from "./trust.js";

export interface ModuleStage {
    readonly level: 1 | 2 | 3;
    readonly attributes: Readonly<Partial<Attributes>>;
    readonly parts: readonly unknown[];
    readonly tokenAttributeBlackboard: JsonObject;
}

const moduleAttributes: Readonly<Record<string, keyof Attributes>> = {
    max_hp: "maxHp",
    atk: "attack",
    def: "defense",
    magic_resistance: "resistance",
    attack_speed: "attackSpeed",
    block_cnt: "blockCapacity",
    cost: "cost",
    respawn_time: "redeployTime",
};

export function selectModule(
    operatorId: string,
    tables: Pick<Tables, "equipment" | "battleEquipment">,
    configuration: Pick<Configuration, "elite" | "level" | "module">,
    trustFrame: TrustFrame,
): ModuleStage | null {
    const selection = configuration.module;
    if (selection === null) {
        return null;
    }

    assertPositiveSafeInteger(selection.level, "module level");

    if (selection.level > 3) {
        throw new RangeError("module level must be between 1 and 3");
    }

    const equipment = record(tables.equipment.equipDict, "module equipment table");
    const raw = record(equipment[selection.id], "module equipment record");
    if (raw.uniEquipId !== selection.id || (raw.tmplId ?? raw.charId) !== operatorId) {
        throw new TypeError("module equipment does not match the selected operator and module");
    }

    const condition = parseUnlock({ phase: raw.unlockEvolvePhase, level: raw.unlockLevel });
    if (!isUnlocked(condition, configuration)) {
        throw new RangeError("module requires a higher elite phase or level");
    }

    const battle = record(tables.battleEquipment[selection.id], "module battle equipment record");
    const selected = denseArray(battle.phases, "module phases").find(
        (value) => record(value, "module phase").equipLevel === selection.level,
    );
    if (selected === undefined) {
        throw new RangeError("unknown module level");
    }

    const minFavor =
        raw.unlockFavors === null
            ? 0
            : record(raw.unlockFavors, "module trust unlocks")[selection.level];
    assertNonnegativeSafeInteger(minFavor, "module required favor point");

    if (trustFrame.favorPoint < minFavor) {
        throw new RangeError("module level requires more trust");
    }

    const stage = record(selected, "module phase");
    const attributes: { -readonly [K in keyof Attributes]?: Attributes[K] } = {};

    for (const entry of parseBlackboard(stage.attributeBlackboard, "module attributes", {
        allowEmptyKeys: false,
        allowMissingValueStr: false,
    })) {
        const key = Object.hasOwn(moduleAttributes, entry.key)
            ? moduleAttributes[entry.key]
            : undefined;
        if (key === undefined || entry.valueStr !== null) {
            throw new TypeError("unsupported module attribute " + entry.key);
        }

        attributes[key] = entry.value;
    }

    return {
        level: selection.level,
        attributes,
        parts: denseArray(stage.parts, "module parts"),
        tokenAttributeBlackboard: record(stage.tokenAttributeBlackboard, "module token attributes"),
    };
}

export function selectParts(
    module: ModuleStage | null,
    target: "TALENT" | "TRAIT",
    recipient: "OPERATOR" | "TOKEN",
): readonly JsonObject[] {
    const parts: JsonObject[] = [];

    for (const value of module?.parts ?? []) {
        const part = record(value, "module part");
        if (
            (part.isToken === true) === (recipient === "TOKEN") &&
            part.validInGameTag == null &&
            part.validInMapTag == null &&
            (part.target === target || part.target === `${target}_DATA_ONLY`)
        ) {
            parts.push(part);
        }
    }

    return parts;
}

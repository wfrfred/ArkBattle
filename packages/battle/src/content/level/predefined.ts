import {
    assertNonnegativeSafeInteger,
    assertNonnegativeNumber,
    assertPositiveSafeInteger,
} from "../../core/common/assert.js";
import {
    initialEffect,
    initialUnit,
    type InitialEffect,
    type InitialUnit,
} from "../../core/battle/index.js";
import { Tile } from "../../core/geometry/coordinate.js";
import { Hooks } from "../../core/hook.js";
import { TICKS_PER_SECOND } from "../../core/tick.js";
import { parseBlackboard, type BlackboardEntry } from "../../data/blackboard.js";
import { denseArray, nonemptyString, record, type JsonObject } from "../../data/json.js";
import type { Tables } from "../../data/tables.js";
import { parseTilePosition } from "../../data/level.js";
import * as crate from "../devices/crate.js";
import * as platform from "../devices/shooting-platform.js";
import * as tentacle from "../devices/tentacle.js";
import * as woodenWall from "../devices/wooden-wall.js";
import { resolveParameters, type Configuration } from "../devices/parameters.js";
import { createTerrainEffect } from "../terrain/controller.js";
import { deepsea, mire, type DeepseaParams, type MireParams } from "../terrain/definition.js";

export type PredefinedCreation =
    | { readonly type: "UNIT"; readonly unit: InitialUnit }
    | { readonly type: "MIRE"; readonly effect: InitialEffect; readonly parameters: MireParams }
    | {
          readonly type: "DEEPSEA";
          readonly effect: InitialEffect;
          readonly parameters: DeepseaParams;
      };

function configuration(value: unknown): Configuration {
    const source = record(value, "predefined character configuration");
    const { phase, level, favorPoint, potentialRank } = source;
    if (phase !== "PHASE_0" && phase !== "PHASE_1" && phase !== "PHASE_2") {
        throw new RangeError("unsupported predefined character phase");
    }

    assertPositiveSafeInteger(level, "predefined character level");
    assertNonnegativeSafeInteger(favorPoint, "predefined character favor point");
    assertNonnegativeSafeInteger(potentialRank, "predefined character potential rank");

    return {
        characterKey: nonemptyString(source.characterKey, "predefined character key"),
        phase,
        level,
        favorPoint,
        potentialRank,
    };
}

function validateCustomization(instance: JsonObject): void {
    for (const key of ["uniEquipIds", "masterInfos", "overrideTalents"] as const) {
        const value = instance[key];
        if (value != null && (!Array.isArray(value) || value.length !== 0)) {
            throw new TypeError(`unsupported predefined character customization ${key}`);
        }
    }
    if (instance.tmplId != null && instance.tmplId !== "") {
        throw new TypeError("unsupported predefined character customization tmplId");
    }
}

function tableRecord(table: JsonObject, key: string, name: string): JsonObject {
    if (!Object.hasOwn(table, key)) {
        throw new RangeError(`unknown ${name} ${key}`);
    }

    return record(table[key], `${name} ${key}`);
}

function skillBinding(
    instance: JsonObject,
    character: JsonObject,
    skills: JsonObject,
    skillId: string,
    prefabKey: string | null,
): JsonObject {
    const { skillIndex, mainSkillLvl } = instance;
    assertNonnegativeSafeInteger(skillIndex, "predefined skill index");
    assertPositiveSafeInteger(mainSkillLvl, "predefined skill level");

    const selected = record(
        denseArray(character.skills, "predefined character skills")[skillIndex],
        "predefined character skill",
    );
    if (
        selected.skillId !== skillId ||
        (selected.overrideTokenKey != null && selected.overrideTokenKey !== "")
    ) {
        throw new TypeError(`unsupported predefined skill selection; expected ${skillId}`);
    }

    const skill = tableRecord(skills, skillId, "skill record");
    if (skill.skillId !== skillId) {
        throw new TypeError(`skill record does not match ${skillId}`);
    }

    const levels = denseArray(skill.levels, `${skillId} levels`);
    // Predefined devices can request a level higher than their one-level skill.
    const level = Math.min(mainSkillLvl, levels.length);
    const data = record(levels[level - 1], `${skillId} level ${level}`);
    const effectivePrefab =
        selected.overridePrefabKey == null || selected.overridePrefabKey === ""
            ? data.prefabId
            : selected.overridePrefabKey;
    if ((effectivePrefab === "" ? null : effectivePrefab) !== prefabKey) {
        throw new TypeError(`unsupported predefined skill prefab for ${skillId}`);
    }

    return data;
}

function requireEmptySkillBlackboards(
    instance: JsonObject,
    data: JsonObject,
    skillId: string,
): void {
    if (denseArray(data.blackboard, `${skillId} blackboard`).length !== 0) {
        throw new TypeError(`unsupported predefined skill blackboard for ${skillId}`);
    }
    if (
        instance.overrideSkillBlackboard != null &&
        denseArray(instance.overrideSkillBlackboard, "predefined skill blackboard overrides")
            .length !== 0
    ) {
        throw new TypeError(`unsupported predefined skill blackboard overrides for ${skillId}`);
    }
}

function skillBlackboard(
    instance: JsonObject,
    character: JsonObject,
    skills: JsonObject,
    skillId: string,
    prefabKey: string | null,
): Map<string, BlackboardEntry> {
    const data = skillBinding(instance, character, skills, skillId, prefabKey);
    const blackboard = new Map<string, BlackboardEntry>();

    for (const entry of parseBlackboard(data.blackboard, `${skillId} blackboard`, {
        allowEmptyKeys: false,
        allowMissingValueStr: false,
    })) {
        const key = entry.key.toLowerCase();
        if (blackboard.has(key)) {
            throw new TypeError(`${skillId} has duplicate blackboard key ${entry.key}`);
        }

        blackboard.set(key, entry);
    }

    for (const entry of instance.overrideSkillBlackboard == null
        ? []
        : parseBlackboard(
              instance.overrideSkillBlackboard,
              "predefined skill blackboard overrides",
              {
                  allowEmptyKeys: false,
                  allowMissingValueStr: false,
              },
          )) {
        blackboard.set(entry.key.toLowerCase(), entry);
    }

    return blackboard;
}

function consumeNumber(blackboard: Map<string, BlackboardEntry>, key: string): number {
    const entry = blackboard.get(key);
    if (entry?.valueStr !== null) {
        throw new TypeError(`predefined skill requires numeric blackboard ${key}`);
    }

    blackboard.delete(key);

    return entry.value;
}

function rejectUnconsumed(blackboard: Map<string, BlackboardEntry>): void {
    if (blackboard.size !== 0) {
        throw new TypeError(
            `unsupported predefined skill blackboard ${[...blackboard.keys()].join(", ")}`,
        );
    }
}

function mireParameters(blackboard: Map<string, BlackboardEntry>): MireParams {
    const massThreshold = consumeNumber(blackboard, "value");
    const maxStacks = consumeNumber(blackboard, "max_stack_cnt");
    assertNonnegativeNumber(massThreshold, "mire weight threshold");
    assertPositiveSafeInteger(maxStacks, "mire maximum stacks");

    const parameters: MireParams = {
        stackIntervalTicks: TICKS_PER_SECOND,
        massThreshold,
        attackSpeedPerStack: consumeNumber(blackboard, "attack_speed"),
        moveSpeedRatioPerStack: consumeNumber(blackboard, "move_speed"),
        maxStacks,
    };
    rejectUnconsumed(blackboard);

    return parameters;
}

function deepseaParameters(blackboard: Map<string, BlackboardEntry>): DeepseaParams {
    if (consumeNumber(blackboard, "skill_max_trigger_time") !== 1) {
        throw new TypeError("deepsea requires a single controller activation");
    }

    const damage = consumeNumber(blackboard, "sea_drown[enemy].damage");
    const speed = consumeNumber(blackboard, "sea_drown[enemy].move_speed");
    assertNonnegativeNumber(damage, "deepsea damage");
    assertNonnegativeNumber(speed, "deepsea speed");

    const parameters: DeepseaParams = {
        damage,
        attackSpeedModifier: consumeNumber(blackboard, "sea_drown[enemy].attack_speed"),
        moveSpeedMultiplier: speed,
    };
    rejectUnconsumed(blackboard);

    return parameters;
}

function validateController(config: Configuration, character: JsonObject): void {
    const phase = record(
        denseArray(character.phases, "predefined character phases")[Number(config.phase.slice(-1))],
        "predefined character phase",
    );
    if (phase.characterPrefabKey !== config.characterKey) {
        throw new TypeError(`predefined character prefab does not match ${config.characterKey}`);
    }

    assertPositiveSafeInteger(phase.maxLevel, "predefined phase maximum level");

    if (config.level > phase.maxLevel) {
        throw new RangeError("predefined controller level exceeds phase maximum");
    }
    if (config.favorPoint !== 0 || config.potentialRank !== 0) {
        throw new TypeError(
            "predefined controller potential and favor modifiers are not supported",
        );
    }
}

function effectInput(terrain: typeof mire | typeof deepsea): InitialEffect {
    return initialEffect({
        definition: createTerrainEffect(terrain, null),
        resistable: false,
        durable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    });
}

/** Converts a predefined instance already selected by the caller. */
export function parsePredefined(
    value: unknown,
    tables: Pick<Tables, "characters" | "skills">,
): PredefinedCreation {
    const instance = record(value, "predefined instance");
    const config = configuration(instance.inst);
    const id = config.characterKey;
    validateCustomization(instance);

    switch (id) {
        case "trap_039_dstnta": {
            const character = tableRecord(tables.characters, id, "predefined character");
            const board = skillBlackboard(
                instance,
                character,
                tables.skills,
                "sktok_dstnta",
                "sktok_dstnta",
            );
            const epDamageRatio = consumeNumber(board, "ep_damage_ratio");
            rejectUnconsumed(board);
            const definition = tentacle.create(tentacle.resolve(config, character, epDamageRatio));
            const tile = parseTilePosition(instance.position, "predefined position");

            return {
                type: "UNIT",
                unit: initialUnit<tentacle.Definition>({
                    definition,
                    position: Tile.center(tile),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile, direction: null } },
                }),
            };
        }

        case woodenWall.treeId: {
            const character = tableRecord(tables.characters, id, "predefined character");
            const board = skillBlackboard(
                instance,
                character,
                tables.skills,
                "sktok_tree",
                "sktok_tree",
            );
            const defense = consumeNumber(board, "def");
            rejectUnconsumed(board);
            const definition = woodenWall.create(resolveParameters(config, character, id), defense);
            const tile = parseTilePosition(instance.position, "predefined position");

            return {
                type: "UNIT",
                unit: initialUnit<woodenWall.Definition>({
                    definition,
                    position: Tile.center(tile),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile, direction: null } },
                }),
            };
        }

        case "trap_1105_accrate": {
            const character = tableRecord(tables.characters, id, "predefined character");
            const skillId = "sktok_accrate";
            const data = skillBinding(instance, character, tables.skills, skillId, null);
            requireEmptySkillBlackboards(instance, data, skillId);
            const definition = crate.create(crate.resolve(config, character));
            const tile = parseTilePosition(instance.position, "predefined position");

            return {
                type: "UNIT",
                unit: initialUnit<crate.Definition>({
                    definition,
                    position: Tile.center(tile),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile, direction: null } },
                }),
            };
        }

        case "trap_1106_achplat": {
            const character = tableRecord(tables.characters, id, "predefined character");
            const skillId = "sktok_achplat";
            const data = skillBinding(instance, character, tables.skills, skillId, skillId);
            requireEmptySkillBlackboards(instance, data, skillId);
            const definition = platform.create(platform.resolve(config, character));
            const tile = parseTilePosition(instance.position, "predefined position");

            return {
                type: "UNIT",
                unit: initialUnit<platform.Definition>({
                    definition,
                    position: Tile.center(tile),
                    hooks: Hooks.empty(),
                    initial: { occupancy: { tile, direction: null } },
                }),
            };
        }

        case "trap_098_mire": {
            const character = tableRecord(tables.characters, id, "predefined character");
            validateController(config, character);

            return {
                type: "MIRE",
                effect: effectInput(mire),
                parameters: mireParameters(
                    skillBlackboard(instance, character, tables.skills, "sktok_mire", "sktok_mire"),
                ),
            };
        }

        case "trap_042_tidectrl": {
            const character = tableRecord(tables.characters, id, "predefined character");
            validateController(config, character);

            return {
                type: "DEEPSEA",
                effect: effectInput(deepsea),
                parameters: deepseaParameters(
                    skillBlackboard(
                        instance,
                        character,
                        tables.skills,
                        "sktok_tidectrl_3",
                        "sktok_tidectrl_3",
                    ),
                ),
            };
        }

        default:
            throw new TypeError(`unsupported predefined content ${id}`);
    }
}

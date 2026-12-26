import {
    initialEffect,
    type Input as BattleInput,
    type InitialEffect,
    type InitialUnit,
} from "../../core/battle/index.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "../../core/common/assert.js";
import type { Seed } from "../../core/common/rng.js";
import { secondsToTicks } from "../../core/tick.js";
import { boolean, denseArray, record, type JsonObject } from "../../data/json.js";
import type { Tables } from "../../data/tables.js";
import type { EnemyResolver } from "../enemies/resolver.js";
import { createTerrainEffect } from "../terrain/controller.js";
import {
    infection,
    hole,
    smog,
    grassland,
    speedup,
    yinYang,
    yinYangSwitch,
} from "../terrain/definition.js";
import { parseBattlefieldMap, type MapOptions } from "./map.js";
import { createActivationResolver } from "./activation.js";
import { parsePredefined } from "./predefined.js";
import { compileSpawnSchedule, type Selection } from "./schedule.js";

export interface FieldSources {
    readonly tables: Pick<Tables, "characters" | "skills">;
    readonly tileDeploymentPrefabs: readonly JsonObject[];
}

export interface Sources extends FieldSources {
    readonly resolveEnemy: EnemyResolver;
}

export interface Configuration {
    readonly schedule: Selection;
    readonly rngState: Seed;
}

function requireEmpty(value: unknown, name: string): void {
    if (value != null && denseArray(value, name).length !== 0) {
        throw new TypeError(`${name} is not supported by standard level assembly`);
    }
}

function options(
    value: unknown,
): Pick<BattleInput, "deployments" | "lifePoints" | "moveMultiplier" | "pushMultiplier"> {
    const source = record(value, "level options");
    const { initialCost, maxCost, costIncreaseTime, characterLimit, maxLifePoint, moveMultiplier } =
        source;

    assertNonnegativeNumber(initialCost, "level initial cost");
    assertNonnegativeNumber(maxCost, "level maximum cost");
    assertPositiveNumber(costIncreaseTime, "level cost recovery interval");
    assertNonnegativeSafeInteger(characterLimit, "level deployment slot limit");
    assertNonnegativeSafeInteger(maxLifePoint, "level life points");
    assertNonnegativeNumber(moveMultiplier, "level push multiplier");

    if (
        source.steeringEnabled !== true ||
        source.functionDisableMask !== "NONE" ||
        source.reachableCheckIgnoreStartTile === true ||
        source.isTrainingLevel === true ||
        source.isHardTrainingLevel === true
    ) {
        throw new TypeError("unsupported standard level options");
    }

    requireEmpty(source.configBlackBoard, "level options blackboard");

    return {
        deployments: [
            {
                id: "player",
                initialCards: [],
                initialEffects: [],
                initialUnits: [],
                costCeiling: 99,
                dp: {
                    initial: initialCost,
                    min: 0,
                    max: maxCost,
                    recoveryInterval: secondsToTicks(costIncreaseTime),
                },
                slot: { limit: characterLimit },
            },
        ],
        lifePoints: { balance: maxLifePoint, temporary: 0 },
        moveMultiplier: 1,
        pushMultiplier: moveMultiplier,
    };
}

export function createField(
    level: JsonObject,
    sources: FieldSources,
): Omit<BattleInput, "schedule" | "rngState"> {
    requireEmpty(level.runes, "level runes");
    requireEmpty(level.globalBuffs, "level global buffs");
    requireEmpty(level.tilesDisallowToLocate, "level tile location restrictions");
    requireEmpty(level.excludeCharIdList, "level operator exclusions");

    const rules = options(level.options);
    const initialUnits: InitialUnit[] = [];
    const initialEffects: InitialEffect[] = [];
    let mire: MapOptions["mire"] = null;
    let deepsea: MapOptions["deepsea"] = null;

    if (level.predefines != null) {
        const predefines = record(level.predefines, "level predefines");
        requireEmpty(predefines.characterCards, "predefined character cards");
        requireEmpty(predefines.tokenCards, "predefined token cards");

        for (const raw of [
            ...denseArray(predefines.characterInsts, "predefined character instances"),
            ...denseArray(predefines.tokenInsts, "predefined token instances"),
        ]) {
            const instance = record(raw, "predefined instance");
            if (boolean(instance.hidden, "predefined hidden")) {
                continue;
            }

            const creation = parsePredefined(instance, sources.tables);

            switch (creation.type) {
                case "UNIT":
                    initialUnits.push(creation.unit);
                    break;

                case "MIRE":
                    if (mire !== null) {
                        throw new TypeError("multiple mire controllers are not supported");
                    }

                    mire = creation.parameters;
                    initialEffects.push(creation.effect);
                    break;

                case "DEEPSEA":
                    if (deepsea !== null) {
                        throw new TypeError("multiple deepsea controllers are not supported");
                    }

                    deepsea = creation.parameters;
                    initialEffects.push(creation.effect);
                    break;
            }
        }
    }

    const map = parseBattlefieldMap(level.mapData, {
        mire,
        deepsea,
        tileDeploymentPrefabs: sources.tileDeploymentPrefabs,
    });

    for (const terrain of [infection, smog, grassland, speedup, hole, yinYang, yinYangSwitch]) {
        if (map.tiles.values().some((tile) => tile.definition.terrain.definition === terrain)) {
            initialEffects.push(
                initialEffect({
                    definition: createTerrainEffect(terrain, null),
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
            );
        }
    }

    return { ...rules, map, initialUnits, initialEffects };
}

export function createLevel(
    level: JsonObject,
    sources: Sources,
    configuration: Configuration,
): BattleInput {
    const field = createField(level, sources);
    const { schedule, rngState } = compileSpawnSchedule(
        level,
        configuration.schedule,
        sources.resolveEnemy,
        configuration.rngState,
        undefined,
        createActivationResolver(level, sources.tables),
    );

    return { ...field, schedule, rngState };
}

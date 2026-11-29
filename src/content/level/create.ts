import {
    initialCard,
    initialEffect,
    type Input as BattleInput,
    type InitialCard,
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
import type {
    Configuration as OperatorConfiguration,
    SkillSelection,
} from "../operators/configuration.js";
import * as melanthaParameters from "../operators/guard/dreadnought/melantha/parameters.js";
import * as melantha from "../operators/guard/dreadnought/melantha/unit.js";
import { createCard as melanthaCard } from "../operators/guard/dreadnought/melantha/card.js";
import * as mudrockParameters from "../operators/defender/juggernaut/mudrock/parameters.js";
import * as mudrock from "../operators/defender/juggernaut/mudrock/unit.js";
import { createCard as mudrockCard } from "../operators/defender/juggernaut/mudrock/card.js";
import * as eyjafjallaParameters from "../operators/caster/core-caster/eyjafjalla/parameters.js";
import * as eyjafjalla from "../operators/caster/core-caster/eyjafjalla/unit.js";
import { createCard as eyjafjallaCard } from "../operators/caster/core-caster/eyjafjalla/card.js";
import { flameBreath } from "../operators/caster/core-caster/eyjafjalla/talent.js";
import * as houndParameters from "../enemies/hound/parameters.js";
import * as hound from "../enemies/hound/unit.js";
import * as crossbowmanParameters from "../enemies/crossbowman/parameters.js";
import * as crossbowman from "../enemies/crossbowman/unit.js";
import { createTerrainEffect } from "../terrain/controller.js";
import { infection, hole, smog } from "../terrain/definition.js";
import { parseBattlefieldMap, type MapOptions } from "./map.js";
import { parsePredefined } from "./predefined.js";
import { compileSpawnSchedule, type EnemyResolver, type Selection } from "./schedule.js";

export interface Sources {
    readonly tables: Tables;
    readonly enemyDatabase: ReadonlyMap<string, JsonObject>;
    readonly tileDeploymentPrefabs: readonly JsonObject[];
}

export interface Configuration {
    readonly roster: readonly {
        readonly id: string;
        readonly configuration: OperatorConfiguration & SkillSelection;
    }[];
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
): Pick<BattleInput, "deployment" | "lifePoints" | "moveMultiplier" | "pushMultiplier"> {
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
        deployment: {
            costCeiling: 99,
            dp: {
                initial: initialCost,
                min: 0,
                max: maxCost,
                recoveryInterval: secondsToTicks(costIncreaseTime),
            },
            slot: { limit: characterLimit },
        },
        lifePoints: { balance: maxLifePoint, temporary: 0 },
        moveMultiplier: 1,
        pushMultiplier: moveMultiplier,
    };
}

function createRoster(
    tables: Tables,
    roster: Configuration["roster"],
): {
    readonly initialCards: readonly InitialCard[];
    readonly initialEffects: readonly InitialEffect[];
} {
    const initialEffects: InitialEffect[] = [];
    const initialCards = roster.map(({ id, configuration }) => {
        switch (id) {
            case melanthaParameters.operatorId: {
                const parameters = melanthaParameters.resolve(configuration, tables);

                return initialCard({
                    definition: melanthaCard(parameters),
                    unitDefinition: melantha.create(parameters),
                });
            }

            case mudrockParameters.operatorId: {
                const parameters = mudrockParameters.resolve(configuration, tables);

                return initialCard({
                    definition: mudrockCard(parameters),
                    unitDefinition: mudrock.create(parameters),
                });
            }

            case eyjafjallaParameters.operatorId: {
                const parameters = eyjafjallaParameters.resolve(configuration, tables);
                if (parameters.flameBreath?.roster) {
                    initialEffects.push(
                        initialEffect({
                            definition: flameBreath(parameters.flameBreath.attackBonus),
                            expiration: { type: "INFINITE" },
                            enabled: true,
                        }),
                    );
                }

                return initialCard({
                    definition: eyjafjallaCard(parameters),
                    unitDefinition: eyjafjalla.create(parameters),
                });
            }

            default:
                throw new RangeError(`unsupported operator content ${id}`);
        }
    });

    return { initialCards, initialEffects };
}

export function createLevel(
    level: JsonObject,
    sources: Sources,
    configuration: Configuration,
): BattleInput {
    requireEmpty(level.runes, "level runes");
    requireEmpty(level.globalBuffs, "level global buffs");
    requireEmpty(level.tilesDisallowToLocate, "level tile location restrictions");
    requireEmpty(level.excludeCharIdList, "level operator exclusions");

    const rules = options(level.options);
    const { initialCards, initialEffects: rosterEffects } = createRoster(
        sources.tables,
        configuration.roster,
    );
    const initialUnits: InitialUnit[] = [];
    const initialEffects = [...rosterEffects];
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

    for (const terrain of [infection, smog, hole]) {
        if (map.tiles.values().some((tile) => tile.definition.terrain.definition === terrain)) {
            initialEffects.push(
                initialEffect({
                    definition: createTerrainEffect(terrain, null),
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }),
            );
        }
    }

    const resolveEnemy: EnemyResolver = ({ id, level, overwrittenData }) => {
        const raw = sources.enemyDatabase.get(id);
        if (raw === undefined) {
            throw new RangeError(`missing enemy database record ${id}`);
        }

        switch (id) {
            case houndParameters.enemyId: {
                const parameters = houndParameters.resolve({ level, overwrittenData }, raw);

                return { ...parameters, definition: hound.create(parameters) };
            }

            case crossbowmanParameters.enemyId: {
                const parameters = crossbowmanParameters.resolve({ level, overwrittenData }, raw);

                return { ...parameters, definition: crossbowman.create(parameters) };
            }

            default:
                throw new RangeError(`unsupported enemy content ${id}`);
        }
    };

    const { schedule, rngState } = compileSpawnSchedule(
        level,
        configuration.schedule,
        resolveEnemy,
        configuration.rngState,
    );

    return {
        ...rules,
        map,
        schedule,
        initialCards,
        initialUnits,
        initialEffects,
        rngState,
    };
}

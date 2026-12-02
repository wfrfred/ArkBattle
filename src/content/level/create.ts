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
} from "../operators/common/parameters/configuration.js";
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
import type { UnitDefinition } from "../../core/battle/deployment/deck/card/index.js";
import { create as createOperatorCard, type Placement } from "../operators/common/card.js";
import * as estelle from "../operators/guard/centurion/estelle/parameters.js";
import { create as createEstelle } from "../operators/guard/centurion/estelle/unit.js";
import * as mousse from "../operators/guard/arts-fighter/mousse/parameters.js";
import { create as createMousse } from "../operators/guard/arts-fighter/mousse/unit.js";
import * as matterhorn from "../operators/defender/protector/matterhorn/parameters.js";
import { create as createMatterhorn } from "../operators/defender/protector/matterhorn/unit.js";
import * as indigo from "../operators/caster/mystic-caster/indigo/parameters.js";
import { create as createIndigo } from "../operators/caster/mystic-caster/indigo/unit.js";
import * as click from "../operators/caster/mech-accord-caster/click/parameters.js";
import { create as createClick } from "../operators/caster/mech-accord-caster/click/unit.js";
import * as jackie from "../operators/guard/fighter/jackie/parameters.js";
import { create as createJackie } from "../operators/guard/fighter/jackie/unit.js";
import * as frostleaf from "../operators/guard/lord/frostleaf/parameters.js";
import { create as createFrostleaf } from "../operators/guard/lord/frostleaf/unit.js";
import * as chestnut from "../operators/medic/wandering-medic/chestnut/parameters.js";
import { create as createChestnut } from "../operators/medic/wandering-medic/chestnut/unit.js";
import * as earthspirit from "../operators/supporter/decel-binder/earthspirit/parameters.js";
import { create as createEarthspirit } from "../operators/supporter/decel-binder/earthspirit/unit.js";
import * as bubble from "../operators/defender/protector/bubble/parameters.js";
import { create as createBubble } from "../operators/defender/protector/bubble/unit.js";
import * as cuora from "../operators/defender/protector/cuora/parameters.js";
import { create as createCuora } from "../operators/defender/protector/cuora/unit.js";
import * as gravel from "../operators/specialist/executor/gravel/parameters.js";
import { create as createGravel } from "../operators/specialist/executor/gravel/unit.js";
import * as cloudtrail from "../operators/specialist/skyranger/cloudtrail/parameters.js";
import { create as createCloudtrail } from "../operators/specialist/skyranger/cloudtrail/unit.js";
import * as podenco from "../operators/supporter/decel-binder/podenco/parameters.js";
import { create as createPodenco } from "../operators/supporter/decel-binder/podenco/unit.js";
import * as utage from "../operators/guard/soloblade/utage/parameters.js";
import { create as createUtage } from "../operators/guard/soloblade/utage/unit.js";
import * as ethan from "../operators/specialist/ambusher/ethan/parameters.js";
import { create as createEthan } from "../operators/specialist/ambusher/ethan/unit.js";
import * as roberta from "../operators/supporter/artificer/roberta/parameters.js";
import { create as createRoberta } from "../operators/supporter/artificer/roberta/unit.js";
import * as specter from "../operators/guard/centurion/specter/parameters.js";
import { create as createSpecter } from "../operators/guard/centurion/specter/unit.js";
import * as wildMane from "../operators/vanguard/charger/wild-mane/parameters.js";
import { create as createWildMane } from "../operators/vanguard/charger/wild-mane/unit.js";
import * as greythroat from "../operators/sniper/marksman/greythroat/parameters.js";
import { create as createGreythroat } from "../operators/sniper/marksman/greythroat/unit.js";
import * as varkis from "../operators/guard/centurion/varkis/parameters.js";
import { create as createVarkis } from "../operators/guard/centurion/varkis/unit.js";
import * as quercus from "../operators/supporter/abjurer/quercus/parameters.js";
import { create as createQuercus } from "../operators/supporter/abjurer/quercus/unit.js";
import * as bison from "../operators/defender/protector/bison/parameters.js";
import { create as createBison } from "../operators/defender/protector/bison/unit.js";
import * as leto from "../operators/guard/lord/leto/parameters.js";
import { create as createLeto } from "../operators/guard/lord/leto/unit.js";
import * as meteorite from "../operators/sniper/artilleryman/meteorite/parameters.js";
import { create as createMeteorite } from "../operators/sniper/artilleryman/meteorite/unit.js";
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
        function card<
            P extends {
                readonly attributes: { readonly cost: number; readonly redeployTime: number };
            },
        >(
            resolve: (configuration: OperatorConfiguration & SkillSelection, tables: Tables) => P,
            create: (p: P) => UnitDefinition,
            placement: Placement,
        ) {
            const p = resolve(configuration, tables);

            return initialCard({
                definition: createOperatorCard({
                    cost: p.attributes.cost,
                    redeployTime: p.attributes.redeployTime,
                    placement,
                }),
                unitDefinition: create(p),
            });
        }
        switch (id) {
            case estelle.operatorId:
                return card(estelle.resolve, createEstelle, "MELEE");

            case mousse.operatorId:
                return card(mousse.resolve, createMousse, "MELEE");

            case matterhorn.operatorId:
                return card(matterhorn.resolve, createMatterhorn, "MELEE");

            case indigo.operatorId:
                return card(indigo.resolve, createIndigo, "RANGED");

            case click.operatorId:
                return card(click.resolve, createClick, "RANGED");

            case jackie.operatorId:
                return card(jackie.resolve, createJackie, "MELEE");

            case frostleaf.operatorId:
                return card(frostleaf.resolve, createFrostleaf, "MELEE");

            case chestnut.operatorId:
                return card(chestnut.resolve, createChestnut, "RANGED");

            case earthspirit.operatorId:
                return card(earthspirit.resolve, createEarthspirit, "RANGED");

            case bubble.operatorId:
                return card(bubble.resolve, createBubble, "MELEE");

            case cuora.operatorId:
                return card(cuora.resolve, createCuora, "MELEE");

            case gravel.operatorId:
                return card(gravel.resolve, createGravel, "MELEE");

            case cloudtrail.operatorId:
                return card(cloudtrail.resolve, createCloudtrail, "MELEE");

            case podenco.operatorId:
                return card(podenco.resolve, createPodenco, "RANGED");

            case utage.operatorId:
                return card(utage.resolve, createUtage, "MELEE");

            case ethan.operatorId:
                return card(ethan.resolve, createEthan, "MELEE");

            case roberta.operatorId:
                return card(roberta.resolve, createRoberta, "MELEE");

            case specter.operatorId:
                return card(specter.resolve, createSpecter, "MELEE");

            case wildMane.operatorId:
                return card(wildMane.resolve, createWildMane, "MELEE");

            case greythroat.operatorId:
                return card(greythroat.resolve, createGreythroat, "RANGED");

            case varkis.operatorId:
                return card(varkis.resolve, createVarkis, "MELEE");

            case quercus.operatorId:
                return card(quercus.resolve, createQuercus, "RANGED");

            case bison.operatorId:
                return card(bison.resolve, createBison, "MELEE");

            case leto.operatorId:
                return card(leto.resolve, createLeto, "MELEE");

            case meteorite.operatorId:
                return card(meteorite.resolve, createMeteorite, "RANGED");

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

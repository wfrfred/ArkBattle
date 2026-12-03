// Contract: [content](../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createLevel } from "../../../dist/content/level/create.js";
import { parseEnemyDatabase } from "../../../dist/data/enemy-database.js";
import { initialize, initialCard, step } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../dist/core/battle/deployment/index.js";
import { at } from "../../../dist/core/battlefield/occupancy.js";
import { all } from "../../../dist/core/unit/index.js";
import { tables } from "../../helpers/operator.js";
import { resolve } from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { create, createCard } from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../fixtures/arknights/${name}.json`, import.meta.url), "utf8"));

function scenario() {
    const source = fixture("level_act1autochess_01");
    const rawCrate = fixture("level_act1autochess_m02").predefines.tokenInsts.find(
        ({ inst }) => inst.characterKey === "trap_1105_accrate",
    );
    const enemyDatabase = parseEnemyDatabase(fixture("main-mode-units"));
    const sources = {
        tables: {
            characters: { ...tables.characters, trap_1105_accrate: fixture("character_trap_1105_accrate") },
            skills: { ...tables.skills, sktok_accrate: fixture("skill_sktok_accrate") },
        },
        enemyDatabase,
        tileDeploymentPrefabs: [
            { prefabKey: "tile_floor", components: [{ fields: { _tileKey: "tile_floor", _advancedBuildableMask: 1 } }] },
            { prefabKey: "tile_floor", components: null },
            { prefabKey: "unused-tile", components: null },
        ],
    };
    const baseTile = { tileKey: "tile_floor", heightType: "LOWLAND", buildableType: "MELEE", passableMask: "ALL", blackboard: null, advancedBuildableMask: 0 };
    const route = {
        ...source.routes[0],
        startPosition: { row: 0, col: 0 },
        endPosition: { row: 0, col: 3 },
        spawnOffset: { x: 0, y: 0 },
        spawnRandomRange: { x: 0, y: 0 },
        checkpoints: [],
    };
    const action = {
        ...source.waves[0].fragments[0].actions[0],
        key: "enemy_1000_gopro", count: 2, routeIndex: 0, interval: 1, preDelay: 0,
        randomSpawnGroupKey: null, weight: 0, managedByScheduler: true, notCountInTotal: false,
    };
    const level = {
        ...source,
        options: { ...source.options, initialCost: 50, characterLimit: 2, moveMultiplier: 0 },
        mapData: { tiles: [baseTile], map: [[0, 0, 0, 0]] },
        routes: [route],
        enemyDbRefs: [{ useDb: true, id: action.key, level: 1, overwrittenData: null }],
        waves: [{ preDelay: 0, postDelay: 0, maxTimeWaitingForNextWave: -1, advancedWaveTag: null,
            fragments: [{ preDelay: 0, actions: [action, { actionType: "UNSUPPORTED" }] }],
        }],
        predefines: {
            characterInsts: [],
            tokenInsts: [{ ...rawCrate, position: { row: 0, col: 3 }, hidden: false },
                { hidden: true, inst: { characterKey: "not-implemented" } }],
            tokenCards: [], characterCards: [],
        },
        bgmEvent: { ignoredVisualMetadata: true },
    };
    const configuration = {
        schedule: { actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex: 0 }], branches: [] },
        rngState: 123,
    };
    return { source, sources, level, action, configuration };
}

function melanthaCard() {
    const p = resolve({
        module: null, elite: 1, level: 55, potential: 6, skillIndex: 0, skillLevel: 7, trust: 100,
    }, tables);
    return initialCard({ definition: createCard(p), unitDefinition: create(p) });
}

test("level assembly owns predefines, selected births and stage resources, not the roster", () => {
    const { source, sources, level, action, configuration } = scenario();
    const input = createLevel(level, sources, configuration);
    assert.equal(input.pushMultiplier, 0);
    assert.equal(createLevel({ ...level, options: source.options }, sources, configuration).pushMultiplier, 0.5);
    assert.deepEqual(input.initialCards, []);
    const levelOnly = initialize(input);
    assert.deepEqual([...cards.all(levelOnly)], []);
    assert.equal(levelOnly.statistics.total, 2);
    assert.equal(levelOnly.lifePoints.balance, source.options.maxLifePoint);
    const crate = all(levelOnly).find(unit => unit.definition.id === "trap_1105_accrate");
    assert.equal(at(levelOnly.battlefield, [3, 0]).occupant, crate.ref);
    assert.equal(all(levelOnly).toArray().length, 1);

    let battle = initialize({ ...input, initialCards: [...input.initialCards, melanthaCard()] });
    const [card] = cards.all(battle);
    assert.deepEqual(cards.positions(battle, card.ref), [[0, 0], [1, 0], [2, 0]]);
    const deployed = cards.deploy(battle, { card: card.ref, tilePosition: [2, 0], direction: "LEFT", quote: null, restrictions: [] });
    assert.ok(deployed.value);
    assert.equal(deployed.value.get(deployed.state).definition.id, "char_208_melan");
    assert.equal(deployed.state.deployment.dp.balance, 50 - 13);
    battle = step(deployed.state, []);
    assert.ok(all(battle).some(unit => unit.definition.id === action.key));
    battle = retreat(battle, deployed.value);
    assert.equal(deployed.value.get(battle), undefined);
    assert.equal(card.ref.get(battle).supply.cooldown, 1800);
});

test("level assembly rejects unsupported level-owned rules, exclusions and predefined cards", () => {
    const { level, sources, configuration } = scenario();
    assert.throws(() => createLevel({ ...level, runes: [{ key: "unsupported" }] }, sources, configuration), /runes/);
    assert.throws(() => createLevel({ ...level, excludeCharIdList: ["char_208_melan"] }, sources, configuration), /operator exclusions/);
    for (const [key, message] of [["characterCards", /predefined character cards/], ["tokenCards", /predefined token cards/]]) {
        assert.throws(() => createLevel({
            ...level, predefines: { ...level.predefines, [key]: [{}] },
        }, sources, configuration), message);
    }
});

test("adding a separately built roster retains the RNG advanced by wave selection", () => {
    const { level, sources, action, configuration } = scenario();
    const candidates = {
        ...level, waves: [{ ...level.waves[0], fragments: [{ preDelay: 0, actions: [
            { ...action, randomSpawnGroupKey: "group", weight: 1, count: 1 },
            { ...action, randomSpawnGroupKey: "group", weight: 1, count: 2 },
        ] }] }],
    };
    const config = {
        ...configuration,
        schedule: { actions: [0, 1].map(actionIndex => ({ waveIndex: 0, fragmentIndex: 0, actionIndex })), branches: [] },
    };
    const input = createLevel(candidates, sources, config);
    assert.notEqual(input.rngState, config.rngState);
    const levelOnly = initialize(input);
    const composed = initialize({ ...input, initialCards: [...input.initialCards, melanthaCard()] });
    assert.equal(composed.execution.rngState, input.rngState);
    assert.equal(composed.statistics.total, levelOnly.statistics.total);
    assert.ok([1, 2].includes(composed.statistics.total));
});

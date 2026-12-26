// Contract: [Level](../../../../../docs/architecture/level.md).
import { account, player } from "../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { writeContent } from "../../../dist/build/content.js";
import { prepareLevel } from "../../../dist/build/level.js";
import { createActivationResolver } from "../../../dist/content/level/activation.js";
import { compileSpawnSchedule } from "../../../dist/content/level/schedule.js";
import { parseRouteDefinition } from "../../../dist/content/level/route.js";
import { createField, createLevel } from "../../../dist/content/level/create.js";
import { createEnemyResolver } from "../../../dist/content/enemies/catalog.js";
import { enemyDatabase } from "../../helpers/enemy-database.js";
import { triggerBranch } from "../../../dist/core/battle/schedule/index.js";
import { loadLevel } from "../../../dist/data/load.js";
import { advanceUntil } from "../../helpers/scenario.js";
import { initialize, initialCard, step } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { retreat } from "../../../dist/core/battle/deployment/index.js";
import { at } from "../../../dist/core/battlefield/occupancy.js";
import { all, remove } from "../../../dist/core/unit/index.js";
import { tables } from "../../helpers/tables.js";
import { resolve } from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import { create, createCard } from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../fixtures/arknights/${name}.json`, import.meta.url), "utf8"));

function scenario() {
    const source = fixture("level_act1autochess_01");
    const rawCrate = fixture("level_act1autochess_m02").predefines.tokenInsts.find(
        ({ inst }) => inst.characterKey === "trap_1105_accrate",
    );
    const sources = {
        tables,
        resolveEnemy: createEnemyResolver(enemyDatabase),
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

function withOperator(input, card, effects = []) {
    assert.equal(input.deployments.length, 1);
    const [deployment] = input.deployments;
    return {
        ...input,
        deployments: [{
            ...deployment,
            initialCards: [...deployment.initialCards, card],
            initialEffects: [...deployment.initialEffects, ...effects],
        }],
    };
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
    assert.deepEqual(input.deployments.map(({ id }) => id), ["player"]);
    const [deployment] = input.deployments;
    assert.deepEqual(deployment.initialCards, []);
    assert.deepEqual(deployment.initialEffects, []);
    assert.deepEqual(deployment.initialUnits, []);
    const levelOnly = initialize(input);
    assert.deepEqual([...cards.all(levelOnly, player(levelOnly))], []);
    assert.equal(levelOnly.statistics.total, 2);
    assert.equal(levelOnly.lifePoints.balance, source.options.maxLifePoint);
    const crate = all(levelOnly).find(unit => unit.definition.id === "trap_1105_accrate");
    assert.equal(at(levelOnly.battlefield, [3, 0]).occupant, crate.ref);
    assert.equal(all(levelOnly).toArray().length, 1);

    let battle = initialize(withOperator(input, melanthaCard()));
    const [card] = cards.all(battle, player(battle));
    assert.deepEqual(cards.positions(battle, card.ref), [[0, 0], [1, 0], [2, 0]]);
    battle = cards.deploy(battle, { card: card.ref, tilePosition: [2, 0], direction: "LEFT", quote: null });
    const [deployed] = card.ref.get(battle).units;
    assert.ok(deployed);
    assert.equal(deployed.get(battle).definition.id, "char_208_melan");
    assert.equal(account(battle).dp.balance, 50 - 13);
    battle = step(battle, []);
    assert.ok(all(battle).some(unit => unit.definition.id === action.key));
    battle = retreat(battle, deployed);
    assert.equal(deployed.get(battle), undefined);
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
    const composed = initialize(withOperator(input, melanthaCard()));
    assert.equal(composed.execution.rngState, input.rngState);
    assert.equal(composed.statistics.total, levelOnly.statistics.total);
    assert.ok([1, 2].includes(composed.statistics.total));
});

// Contract: [Content build](../../../../../docs/architecture/build.md).
test("a generated application loads its level, roster effect and overridden death summon", async (t) => {
    const { level, sources, configuration, action } = scenario();
    action.key = "enemy_1132_sarchn";
    level.enemyDbRefs = [{
        id: action.key, useDb: true, level: 0,
        overwrittenData: {
            talentBlackboard: [{ key: "deathrattle.enemy_key", value: 0, valueStr: "enemy_1138_tumor" }],
        },
    }];
    const cache = join(import.meta.dirname, "../../../.cache");
    mkdirSync(cache, { recursive: true });
    const output = mkdtempSync(join(cache, "content-"));
    t.after(() => rmSync(output, { recursive: true, force: true }));
    const version = await writeContent(output, {
        tables, database: enemyDatabase,
        operatorIds: ["char_180_amgoat"], enemyIds: [action.key],
        levels: new Map([["stage", prepareLevel(level, sources)]]),
    });
    const { content } = await import(pathToFileURL(join(output, "index.mjs")));
    content.assertVersion(version);
    const stage = await content.loadLevel("stage");
    const resolveEnemy = await content.loadEnemies([action.key]);
    const input = createLevel(stage.level, { ...stage.sources, resolveEnemy }, configuration);
    const operator = await content.loadOperator("char_180_amgoat");
    const { card, effects } = operator.resolve({
        elite: 2, level: 90, potential: 1, trust: 200, skillIndex: 1, skillLevel: 10,
        module: { id: "uniequip_002_amgoat", level: 3 },
    });
    assert.equal(effects.length, 1);
    let battle = initialize(withOperator(input, card, effects));
    battle = step(battle, []);
    const spider = all(battle).find(unit => unit.definition.id === action.key);
    battle = remove(battle, spider.ref, { reason: "DEATH", killer: null });
    while (battle.tick < 8) battle = step(battle, []);
    assert.ok(all(battle).some(unit => unit.definition.id === "enemy_1138_tumor"));
});

test("Quintus summons hidden devices by alias from packaged level data and refreshes repeated positions", async () => {
    const level = await loadLevel(new URL(
        "../../../../../assets/arknights-game-data/zh_CN/gamedata/levels/activities/act3autochess/level_act3autochess_h07_04.json",
        import.meta.url,
    ));
    level.predefines.tokenInsts.unshift({ hidden: true });
    const { sources } = prepareLevel(level, { tables, tileDeploymentPrefabs: [] });
    const branch = "dslily_dstnta";
    const selection = {
        actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex: 20 }],
        branches: [branch],
    };
    const { schedule, rngState } = compileSpawnSchedule(
        level, selection, createEnemyResolver(enemyDatabase), 1,
        route => parseRouteDefinition(route, "MOVE"),
        createActivationResolver(level, sources.tables),
    );
    const input = { ...createField(level, sources), schedule, rngState };
    const atFirst = state => at(state.battlefield, [7, 4])?.occupant;
    const start = initialize(input);
    assert.equal(atFirst(start), undefined);
    let state = advanceUntil(start, atFirst, 1600);
    const first = atFirst(state);
    assert.equal(first.get(state).definition.id, "trap_039_dstnta");
    for (let i = 1; i < schedule.branches[branch].phases.length; i++) {
        state = triggerBranch(state, branch, false);
    }
    assert.equal(first.get(state), undefined);
    assert.deepEqual(all(state).filter(u => u.definition.id === "trap_039_dstnta").map(u => u.position).toArray(),
        [[9, 2], [7, 2], [9, 4], [7, 4]]);
});

// Contract: [Level](../../../docs/architecture/level.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Hooks } from "../../../dist/core/hook.js";
import { parseBattlefieldMap } from "../../../dist/content/level/map.js";
import { parseRouteDefinition } from "../../../dist/content/level/route.js";
import { compileSpawnSchedule } from "../../../dist/content/level/schedule.js";
import { selectEnemyLayers, mergeDefinedFields } from "../../../dist/data/enemy-database.js";
import { readSpawnFacts } from "../../../dist/content/enemies/common/parameters.js";
import { resolve as resolveHound } from "../../../dist/content/enemies/hound/parameters.js";
import { resolve as resolveCrossbowman } from "../../../dist/content/enemies/crossbowman/parameters.js";
import { initialize, step } from "../../../dist/core/battle/index.js";
import { emptyDeployment } from "../../helpers/battle.js";
import { isCompleted, triggerBranch } from "../../../dist/core/battle/schedule/index.js";
import { remove } from "../../../dist/core/unit/operations.js";
import { all, ref } from "../../../dist/core/unit/query.js";
import { get } from "../../helpers/battle.js";
import { enemyDatabase } from "../../helpers/enemy-database.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../../fixtures/arknights/${name}.json`, import.meta.url), "utf8"));

function source() {
    const level = fixture("level_act1autochess_01");
    const original = level.waves[0].fragments[0].actions[0];
    const action = (key, group, weight, count = 1) => ({
        ...original, key, randomSpawnGroupKey: group, weight, count,
        preDelay: 0, interval: 0.1, routeIndex: 0,
    });
    const actions = [
        action("A", "group", 0),
        { ...action("N", null, 0), dontBlockWave: true },
        { ...action("B", "group", 1, 2), managedByScheduler: false, isUnharmfulAndAlwaysCountAsKilled: true },
    ];
    const definitions = new Map(actions.map(({ key }) => [key, {
        id: key, hooks: Hooks.empty(), route: { alwaysCheckCurrentPoint: true },
        locomotion: { speed: { default: 0, min: 0, max: null }, halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    }]));

    return {
        level: {
            ...level,
            enemyDbRefs: actions.map(({ key }) => ({ id: key, level: 0, useDb: true, overwrittenData: null })),
            extraRoutes: level.routes,
            waves: [{ ...level.waves[0], preDelay: 0, postDelay: 0, fragments: [{ preDelay: 0, actions }] }],
            branches: {},
        },
        resolve: ({ id }) => ({
            definition: definitions.get(id),
            notCountInTotal: false,
            lifePointLoss: 2,
        }),
        actions,
    };
}

test("native routes compile patrol loops and retain wait anchors before birth", () => {
    const raw = fixture("level_act1autochess_h07_02");
    const routes = raw.routes.map((route) => parseRouteDefinition(route));
    assert.deepEqual(routes.map(({ mode }) => mode), raw.routes.map(({ motionMode }) => motionMode));
    assert.deepEqual(routes[6].plan.checkpoints.map(({ type }) => type), ["MOVE", "MOVE", "MOVE", "GOTO"]);
    assert.equal(routes[6].plan.checkpoints[3].index, 0);

    const route = parseRouteDefinition({
        ...raw.routes[0],
        visitEveryCheckPoint: true,
        checkpoints: ["WAIT_FOR_SECONDS", "WAIT_FOR_PLAY_TIME", "WAIT_CURRENT_WAVE_TIME", "WAIT_CURRENT_FRAGMENT_TIME"]
            .map((type) => ({ type, time: 1 })),
    });
    assert.deepEqual(route.plan.destination, {
        type: "EXIT", position: [raw.routes[0].endPosition.col, raw.routes[0].endPosition.row],
        requireFinish: true,
    });
    assert.equal(routes[0].plan.destination.requireFinish, false);
    assert.equal(parseRouteDefinition({ ...raw.routes[0], endPosition: null }).plan.destination, null);
    assert.deepEqual(route.plan.checkpoints.map(({ anchor, tick }) => [anchor, tick]), [
        ["ENTER", 30], ["BATTLE", 30], ["WAVE", 30], ["FRAGMENT", 30],
    ]);
});

test("native dragon branch uses the default one point loss when the database leaves it undefined", () => {
    const level = fixture("level_act1autochess_01");
    const raw = fixture("enemy_9012_acloon");
    assert.deepEqual(raw.Value[0].enemyData.lifePointReduce, { m_defined: false, m_value: 0 });
    const compiled = compileSpawnSchedule(level, { actions: [], branches: ["dragon"] }, reference => {
        assert.equal(reference.id, raw.Key);
        const { id, layers } = selectEnemyLayers(raw, reference.level, reference.overwrittenData);
        const facts = readSpawnFacts(mergeDefinedFields(layers));
        return {
            definition: { id, hooks: Hooks.empty(), route: { alwaysCheckCurrentPoint: true } },
            ...facts,
        };
    }, 123);
    const [spawn] = compiled.schedule.branches.dragon.phases[0].entries;
    assert.equal(spawn.definition.id, raw.Key);
    assert.equal(spawn.plan.destination.type, "EXIT");
    assert.equal(spawn.statistics, null);
    assert.equal(spawn.lifePointLoss, 1);
});

test("selected enemies use database references and require synchronous births", () => {
    const { level, resolve } = source();
    const selection = {
        actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex: 1 }],
        branches: [],
    };
    const compiled = compileSpawnSchedule(level, selection, reference => {
        assert.deepEqual(reference, { id: "N", level: 0, overwrittenData: null });
        return resolve(reference);
    }, 123);
    assert.equal(compiled.schedule.waves[0].fragments[0].entries.length, 1);

    const legacy = compileSpawnSchedule(level, selection, reference => ({
        ...resolve(reference), delayToBornTicks: 0,
    }), 123);
    assert.deepEqual(legacy.schedule, compiled.schedule);
    assert.throws(() => compileSpawnSchedule(level, selection, reference => ({
        ...resolve(reference), delayToBornTicks: 1,
    }), 123), /synchronous enemy births/);

    level.enemyDbRefs.find(({ id }) => id === "N").useDb = false;
    assert.throws(() => compileSpawnSchedule(level, selection, () => {
        assert.fail("unsupported reference reached resolver");
    }, 123), /useDb=false/);
});

test("main random groups preserve source order and expand the selected count once", () => {
    const { level, resolve, actions } = source();
    const seed = 123;
    const selectedLevel = {
        ...level,
        // Unused route and enemy reference, even when belonging to a losing candidate.
        routes: [...level.routes, { motionMode: "unsupported" }],
        enemyDbRefs: level.enemyDbRefs.map((reference) =>
            reference.id === "A" ? { ...reference, useDb: false } : reference
        ),
        waves: [{ ...level.waves[0], fragments: [{ preDelay: 0, actions: [
            { ...actions[0], routeIndex: level.routes.length },
            { ...actions[1], uiPreviewKey: "unused UI metadata" },
            actions[2],
            { actionType: "ACTIVATE_PREDEFINED" },
        ] }] }],
        branches: { unused: { phases: [{ preDelay: 0, actions: [{ actionType: "STORY" }] }] } },
    };
    const compiled = compileSpawnSchedule(selectedLevel, {
        actions: [0, 1, 2].map((actionIndex) => ({ waveIndex: 0, fragmentIndex: 0, actionIndex })),
        branches: [],
    }, resolve, seed, (rawRoute) => parseRouteDefinition(rawRoute, "MOVE"));
    const spawns = compiled.schedule.waves[0].fragments[0].entries;

    assert.deepEqual(spawns.map(({ definition }) => definition.id), ["N", "B", "B"]);
    assert.deepEqual(spawns.map(({ atTick }) => atTick), [0, 0, 3]);
    assert.deepEqual(spawns.map(({ mode }) => mode), Array(3).fill(level.routes[0].motionMode));
    assert.deepEqual(spawns.map(({ wait }) => wait), ["FINAL", "NONE", "NONE"]);
    assert.deepEqual(spawns.map(({ statistics }) => statistics), ["NORMAL", "ALWAYS_KILLED", "ALWAYS_KILLED"]);
    assert.deepEqual(spawns.map(({ lifePointLoss }) => lifePointLoss), [2, 0, 0]);
    assert.deepEqual(spawns.map(({ plan }) => plan.destination.type), ["MOVE", "MOVE", "MOVE"]);
    assert.notEqual(compiled.rngState, seed);
    assert.deepEqual(compiled.omittedActions, ["waves[0].fragments[0].actions[3]"]);
    assert.deepEqual(compiled.inactiveBranches, ["unused"]);
    assert.throws(() => compileSpawnSchedule(selectedLevel, {
        actions: [{ waveIndex: 0, fragmentIndex: 0, actionIndex: 3 }], branches: [],
    }, resolve, seed), /unsupported actionType/);
    assert.throws(() => compileSpawnSchedule(selectedLevel, {
        actions: [], branches: ["unused"],
    }, resolve, seed), /unsupported actionType/);
    assert.throws(() => compileSpawnSchedule({
        ...selectedLevel, waves: [{ ...selectedLevel.waves[0], advancedWaveTag: "bosswave" }],
    }, { actions: [], branches: [] }, resolve, seed), /advanced wave triggers/);
    const packedActions = level.waves[0].fragments[0].actions.map((action) => ({
        ...action, weight: action.randomSpawnGroupKey === null ? 0 : 1,
        randomSpawnGroupPackKey: action.key === "A" ? "pack" : null,
    }));
    assert.throws(() => compileSpawnSchedule({ ...level, waves: [{ ...level.waves[0],
        fragments: [{ preDelay: 0, actions: packedActions }],
    }] }, { actions: [0, 1, 2].map((actionIndex) => ({ waveIndex: 0, fragmentIndex: 0, actionIndex })),
        branches: [] }, resolve, 1), /random packs/);

});

test("branch groups retain whole candidates for runtime choice and preserve entry order", () => {
    const { level, resolve, actions } = source();
    const phase = { preDelay: 0, actions: [actions[0], actions[2], actions[1]] };
    const compiled = compileSpawnSchedule({ ...level, waves: [], branches: { sample: { phases: [phase] } } }, {
        actions: [], branches: ["sample"],
    }, resolve, 123);
    const entries = compiled.schedule.branches.sample.phases[0].entries;

    assert.deepEqual(entries[0].options.map(({ weight, entries }) => [weight, entries.length]), [[0, 1], [1, 2]]);
    assert.equal(entries[1].definition.id, "N");
    assert.equal(entries[1].wait, "FINAL");
    assert.deepEqual(entries[0].options.flatMap(({ entries }) => entries.map(({ statistics }) => statistics)), [null, null, null]);
    assert.equal(entries[1].statistics, null);
    assert.deepEqual(entries[0].options.flatMap(({ entries }) => entries.map(({ lifePointLoss }) => lifePointLoss)), [2, 0, 0]);
    assert.equal(entries[1].lifePointLoss, 2);
    assert.equal(compiled.rngState, 123);
});

test("Action and Enemy notCountInTotal release scheduling from still-present units", () => {
    const raw = fixture("level_act1autochess_01");
    const wave = { ...raw.waves[0], preDelay: 0, postDelay: 0, maxTimeWaitingForNextWave: -1 };
    const action = { ...wave.fragments[0].actions[0], key: "enemy_1000_gopro", count: 1, preDelay: 0, interval: 0 };
    const enemy = "enemy_1003_ncbow";
    raw.waves = [
        { ...wave, fragments: [{ preDelay: 0, actions: [
            { ...action, notCountInTotal: true },
            action,
            { ...action, key: enemy },
        ] }] },
        { ...wave, fragments: [] },
    ];
    raw.extraRoutes = raw.routes;
    raw.branches = { uncounted: { phases: [{ preDelay: 0, actions: [
        { ...action, key: enemy, forceBlockWaveInBranch: true },
    ] }] } };
    raw.enemyDbRefs = [
        { id: action.key, useDb: true, level: 0, overwrittenData: null },
        { id: enemy, useDb: true, level: 0, overwrittenData: {
            attributes: {}, notCountInTotal: { m_defined: true, m_value: true },
            lifePointReduce: { m_defined: true, m_value: 3 },
        } },
    ];
    const map = parseBattlefieldMap(raw.mapData, { mire: null, deepsea: null, tileDeploymentPrefabs: [] });
    const definition = {
        id: "scheduled-unit", hooks: Hooks.empty(),
        route: { alwaysCheckCurrentPoint: true },
        locomotion: { speed: { default: 0, min: 0, max: null }, halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
    };
    const compiled = compileSpawnSchedule(raw, {
        actions: [0, 1, 2].map((actionIndex) => ({ waveIndex: 0, fragmentIndex: 0, actionIndex })),
        branches: ["uncounted"],
    }, (reference) => {
        const record = enemyDatabase.get(reference.id);
        const parameters = (reference.id === enemy ? resolveCrossbowman : resolveHound)(reference, record);
        assert.equal("delayToBornTicks" in parameters, false);
        const { notCountInTotal, lifePointLoss } = parameters;
        return { definition, notCountInTotal, lifePointLoss };
    }, 7);
    const spawns = compiled.schedule.waves[0].fragments[0].entries;
    assert.deepEqual(spawns.map(({ wait }) => wait), ["NONE", "WAVE", "NONE"]);
    assert.deepEqual(spawns.map(({ statistics }) => statistics), [null, "NORMAL", null]);
    assert.deepEqual(spawns.map(({ lifePointLoss }) => lifePointLoss), [1, 1, 3]);
    assert.equal(compiled.schedule.branches.uncounted.phases[0].entries[0].lifePointLoss, 3);
    let state = step(initialize({
        map, schedule: compiled.schedule, initialUnits: [], initialEffects: [],
        lifePoints: { balance: raw.options.maxLifePoint, temporary: 0 },
        moveMultiplier: 1, pushMultiplier: raw.options.moveMultiplier, deployment: emptyDeployment, initialCards: [], rngState: compiled.rngState,
    }), []);
    const waiting = ref(get(state, 1));
    assert.deepEqual(state.schedule.waiting, { wave: [waiting], final: [waiting] });
    state = triggerBranch(state, "uncounted", false);
    assert.deepEqual(state.schedule.waiting, { wave: [waiting], final: [waiting] });
    state = step(remove(state, waiting, { reason: "DEATH", killer: null }), []);
    assert.equal(isCompleted(state.schedule), true);
    assert.deepEqual(all(state).map(unit => unit.ref.id).toArray(), [0, 2, 3]);
    assert.deepEqual(state.statistics, { total: 1, finished: 1, killed: 1, pending: new Map() });
    assert.equal(state.lifePoints.balance, raw.options.maxLifePoint);
    state = remove(state, ref(get(state, 2)), { reason: "EXIT" });
    assert.equal(state.lifePoints.balance, Math.max(0, raw.options.maxLifePoint - 3));
});

test("main random groups thread one seed across groups, fragments and waves", () => {
    const { level, resolve, actions } = source();
    const group = key => [actions[0], actions[2]].map(action => ({
        ...action, count: 1, weight: 1, randomSpawnGroupKey: key,
    }));
    const fragment = actions => ({ preDelay: 0, actions });
    const wave = fragments => ({ ...level.waves[0], fragments });
    const waves = [
        wave([fragment([...group("first"), ...group("second")]), fragment(group("third"))]),
        wave([fragment(group("fourth"))]),
    ];
    const selection = {
        actions: waves.flatMap((wave, waveIndex) => wave.fragments.flatMap((fragment, fragmentIndex) =>
            fragment.actions.map((_, actionIndex) => ({ waveIndex, fragmentIndex, actionIndex }))
        )),
        branches: [],
    };
    const input = { ...level, waves };
    const compiled = compileSpawnSchedule(input, selection, resolve, 17);

    assert.deepEqual(compiled.schedule.waves.map(wave => wave.fragments.map(fragment =>
        fragment.entries.map(entry => entry.definition.id)
    )), [[["B", "A"], ["B"]], [["A"]]]);
    assert.equal(compiled.rngState, 3031295973);
    assert.deepEqual(compileSpawnSchedule(input, selection, resolve, 17), compiled);
    assert.throws(() => compileSpawnSchedule(input, { actions: [], branches: [] }, resolve, -1), /seed must be an unsigned 32-bit integer/);
});

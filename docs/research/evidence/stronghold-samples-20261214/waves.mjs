import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getData } from "../../vendor/stronghold/server/data.js";
import { GameData } from "../../vendor/stronghold/server/match/gamedata.js";
import { buildNormalWave } from "../../vendor/stronghold/server/match/waves.js";
import { createRng } from "../../vendor/stronghold/server/sim/rng.js";
import { loadLevel } from "../../dist/data/load.js";
import { enemyDatabase } from "../../test/helpers/enemy-database.js";
import { createLevel } from "../../dist/content/level/create.js";
import { initialize, step } from "../../dist/core/battle/index.js";
import { setHook, entered } from "../../dist/core/battle/unit-hook.js";

const data = getData();
const gd = new GameData(data, "mode_multi_abyss");
const path = new URL("../../vendor/stronghold/test/fixtures/official-waves.json", import.meta.url);
const { entries } = JSON.parse(readFileSync(path, "utf8"));
const templates = new Map();

function generate(key, round) {
    const entry = data.factions.entries[key];
    const picks = [];
    picks[round] = {
        round, key, type: entry.type, normal: entry.N[0].key, elite: entry.E[0].key,
        fly: entry.fly, firstHalf: entry.firstHalf,
    };
    return buildNormalWave(gd, createRng(1), { picks }, round);
}

async function translate({ templateId, spawns }) {
    if (!templates.has(templateId)) {
        const file = "assets/arknights-game-data/zh_CN/gamedata/levels/activities/act1autochess/level_" + templateId + ".json";
        templates.set(templateId, await loadLevel(file));
    }
    const raw = templates.get(templateId);
    const [wave] = raw.waves;
    const [fragment] = wave.fragments;
    const ids = new Set();
    let weighted = 0;
    const actions = spawns.map(({ actionIndex, enemyKey, count, interval, routeIndex, time }) => {
        ids.add(enemyKey);
        const action = fragment.actions[actionIndex];
        assert.equal(action.routeIndex, routeIndex);
        assert.equal(action.preDelay, time);
        assert.equal(action.randomSpawnGroupKey, null);
        assert.equal(action.randomSpawnGroupPackKey, null);
        if (action.weight) weighted++;
        return { ...action, key: enemyKey, count, interval, weight: 0 };
    });
    const level = {
        ...raw, waves: [{ ...wave, fragments: [{ ...fragment, actions }] }],
        enemyDbRefs: Array.from(ids, id => ({ id, useDb: true, level: 0, overwrittenData: null })),
    };
    const selection = { actions: actions.map((_, actionIndex) => ({ waveIndex: 0, fragmentIndex: 0, actionIndex })), branches: [] };
    const input = createLevel(level, { tables: {}, tileDeploymentPrefabs: [], enemyDatabase }, { schedule: selection, rngState: 1 });
    return { input, weighted };
}

function inspect(input, spawns) {
    const compiled = input.schedule.waves[0].fragments[0].entries;
    let cursor = 0;
    const actual = [];
    for (const { actionIndex, count } of spawns) {
        const group = compiled.slice(cursor, cursor + count);
        cursor += count;
        assert.equal(new Set(group.map(s => s.definition.id)).size, 1);
        assert.equal(new Set(group.map(s => s.plan.startPosition[1])).size, 1);
        const row = group[0].plan.startPosition[1];
        assert.ok(row === 9 || row === 12);
        actual.push([actionIndex, group[0].definition.id.slice(6), group.length, row === 12 ? "U" : "L"].join(":"));
    }
    assert.equal(cursor, compiled.length);
    return { text: actual.join(" "), compiled };
}

function play(input, compiled) {
    let state = initialize(input);
    const expected = compiled.map(s => [s.atTick, s.definition.id, s.mode, s.plan.startPosition[1]].join("/")).sort();
    const scheduled = new Set(compiled.map(s => s.definition));
    const observed = [];
    state = setHook(state, entered, {
        id: "record-spawns",
        priority: 0,
        invoke(current, unit) {
            if (scheduled.has(unit.definition)) {
                observed.push([current.tick, unit.definition.id, unit.locomotion.mode, unit.route.main.plan.startPosition[1]].join("/"));
            }
            return { state: current, value: undefined };
        },
    });
    const last = Math.max(...compiled.map(s => s.atTick));
    while (state.tick <= last) state = step(state, []);
    assert.deepEqual(observed.sort(), expected);
    return observed.length;
}

const ids = new Set();
let samples = 0, weightedActions = 0, weightedSamples = 0, count = 0, births = 0;
const demo = ["1325_cbgpro_2", "1305_mhslim_2", "1010_demon_2"];
for (const [short, rounds] of Object.entries(entries)) {
    for (const [round, expected] of Object.entries(rounds)) {
        const wave = generate("enemy_" + short, Number(round));
        const { input, weighted } = await translate(wave);
        const { text, compiled } = inspect(input, wave.spawns);
        assert.equal(text, expected, short + " R" + round);
        samples++;
        weightedActions += weighted;
        if (weighted) weightedSamples++;
        count += compiled.length;
        for (const s of compiled) ids.add(s.definition.id);
        const screenshot = round === "1" && demo.includes(short);
        if (screenshot || process.argv.includes("--all")) {
            if (samples % 50 === 0) console.log("Running sample", samples);
            const n = play(input, compiled);
            births += n;
            if (screenshot) console.log(short, "R1", text, n, "spawned");
        }
    }
}
console.log({ samples, templates: templates.size, ids: ids.size, count, births, weightedActions, weightedSamples });

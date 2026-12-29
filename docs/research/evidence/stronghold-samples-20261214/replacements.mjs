import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { battle } from "../../test/helpers/battle.js";
import { effectInitial } from "../../test/helpers/effect.js";
import { enemyDatabase } from "../../test/helpers/enemy-database.js";
import { createEnemyResolver } from "../../dist/content/level/enemy.js";
import { all, remove } from "../../dist/core/unit/index.js";
import { install } from "../../dist/core/effect/index.js";
import { silence } from "../../dist/core/effects/abnormal/index.js";
import { step } from "../../dist/core/battle/index.js";
import { isCompleted } from "../../dist/core/battle/schedule/index.js";

const file = new URL("../../vendor/stronghold/test/sim/regulation-death-spawns.test.js", import.meta.url);
const cases = [...readFileSync(file, "utf8").matchAll(/\['(enemy_\w+)', '(enemy_\w+)', (\d+)\]/g)];
assert.equal(cases.length, 12);
const resolve = createEnemyResolver(enemyDatabase);

function oneWave(id) {
    const { definition, lifePointLoss } = resolve({ id, level: 0, overwrittenData: null });
    const entry = {
        definition, lifePointLoss, wait: "WAVE", statistics: "NORMAL", atTick: 0, mode: "WALK",
        offset: [0, 0], randomRange: [0, 0],
        plan: { startPosition: [7, 10], destination: null, checkpoints: [] },
    };
    const wave = {
        preDelayTicks: 0, postDelayTicks: 0, maxWaitingTicks: null,
        fragments: [{ preDelayTicks: 0, entries: [entry] }],
    };
    const state = battle([], { rows: 13, columns: 11, schedule: { waves: [wave], branches: {} } });
    return step(state, []);
}

function check(id, childId, seconds) {
    const parent = oneWave(id);
    const [unit] = all(parent);
    assert.equal(isCompleted(parent.schedule), false);
    let leaked = remove(parent, unit.ref, { reason: "EXIT" });
    for (let tick = 0; tick < 36; tick++) {
        leaked = step(leaked, []);
        assert.equal([...all(leaked)].length, 0);
    }

    const silenced = install(parent, unit.ref, silence, effectInitial).state;
    let state = remove(silenced, unit.ref, { reason: "DEATH", killer: null });
    const death = state.tick;
    const gap = [];
    while (state.tick < death + 30 * seconds) {
        assert.equal([...all(state)].length, 0);
        state = step(state, []);
        if (isCompleted(state.schedule)) gap.push(state.tick);
    }
    if (seconds > 0) state = step(state, []);
    const children = [...all(state)];
    assert.deepEqual(children.map(child => child.definition.id), [childId]);
    assert.equal(isCompleted(state.schedule), false);
    const cleared = step(remove(state, children[0].ref, { reason: "DEATH", killer: null }), []);
    assert.equal(isCompleted(cleared.schedule), true);
    return { id, childId, seconds, death, childVisible: state.tick, completedBeforeChild: gap.length };
}
console.table(cases.map(([, id, child, seconds]) => check(id, child, Number(seconds))));

// Contract: [Greythroat](../../../../../../../docs/content/operators/sniper/marksman/greythroat.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target as enemy } from "../../../../helpers/scenario.js";

const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
function setup(config = {}, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...placeOperator(battle([], { rngState }), create(parameters), [2, 1]), parameters };
}
function hits(state, count) {
    const events = [];
    const releases = [];
    for (let i = 0; i < 150 && events.length < count; i++) {
        state = step(state, []);
        events.push(...state.events.filter(e => e.type === "DAMAGE"));
        releases.push(...state.events.filter(e => e.type === "ACTION_RELEASED"));
    }
    assert.equal(events.length, count);
    return { state, events, releases };
}

test("Greythroat S1 releases two independent critical rolls at distinct times", () => {
    const host = setup({}, 1);
    const target = enemy(host.state, [4,1]);
    const fueled = modify(target.state, host.ref, 12, false).state;
    const { events, state, releases } = hits(fueled, 2);
    assert.equal(releases.length, 1);
    assert.equal(events[0].targetUnitId, target.ref.id);
    assert.equal(events[1].targetUnitId, target.ref.id);
    assert.ok(events[0].tick < events[1].tick);
    const damage = host.parameters.attributes.attack * 1.4;
    assert.ok(Math.abs(events[0].amount - damage) < 1e-6);
    assert.ok(Math.abs(events[1].amount - damage * 1.5) < 1e-6);
    assert.equal(host.ref.get(state).skill.sp.value, 8);
});

test("Greythroat S2 commits a three-shot attack without multiple ACTION SP recovery", () => {
    const host = setup({ skillIndex: 1 });
    const target = enemy(host.state, [4,1]);
    const fueled = modify(target.state, host.ref, 30, false).state;
    const activated = step(fueled, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    const { events, state, releases } = hits(activated, 3);
    assert.equal(releases.length, 1);
    assert.equal(releases[0].sourceUnitId, host.ref.id);
    assert.ok(events.every(e => e.targetUnitId === target.ref.id));
    assert.ok(events[0].tick < events[1].tick && events[1].tick < events[2].tick);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

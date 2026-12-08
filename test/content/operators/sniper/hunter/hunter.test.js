// Contract: [Hunter trait and module](../../../../../docs/content/operators/sniper/hunter/snow-hunter.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "../../../../../dist/content/operators/sniper/hunter/snow-hunter/parameters.js";
import { create } from "../../../../../dist/content/operators/sniper/hunter/snow-hunter/unit.js";
import { step } from "../../../../../dist/core/battle/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { advanceTo, advanceUntil, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { vitality } from "../../../../helpers/attribute.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 0, level: 50, potential: 1, trust: 100, skillIndex: 0, skillLevel: 1, module: null };

test("Hunter loads a real exclusive round only below capacity, at a fixed period without attack SP", () => {
    const parameters = resolve(profile, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const reload = state => source.ref.get(state).action.actions.get("hunter/reload");
    let state = advanceTo(source.state, 60);
    assert.equal(reload(state).state.count, 4);
    assert.equal(reload(state).execution, null);

    const victim = target(state, [3, 1]);
    state = step(victim.state, []);
    assert.equal(reload(state).state.count, 4);
    state = advanceUntil(state, current => reload(current).state.count === 3, 48);
    assert.equal(victim.ref.get(state).vitality.health.hp, 10000);
    state = advanceUntil(state, current => current.events.some(e => e.type === "DAMAGE"), 15);
    near(state.events.find(e => e.type === "DAMAGE").amount, parameters.attributes.attack * 1.2);
    state = remove(state, victim.ref, { reason: "SCRIPT" });

    state = advanceUntil(state, current => reload(current).execution !== null, 48);
    const started = reload(state).execution.startedAtTick;
    state = update(state, source.ref, actions.setSpeedRange({ min: 200, max: 200 }));
    const incoming = target(state, [3, 1]);
    state = advanceTo(incoming.state, started + 48);
    assert.equal(reload(state).state.count, 3);
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(source.ref.get(state).skill.sp.value, 1);
    state = step(state, []);
    assert.equal(reload(state).state.count, 4);
    assert.equal(source.ref.get(state).skill.sp.value, 1);
    assert.ok(!state.events.some(e => e.type === "ACTION_RELEASED"));
    assert.ok(source.ref.get(state).action.actions.get("normal-attack").execution);
});

test("HUN-X loads two rounds together only when the magazine is empty, despite a target", () => {
    const parameters = resolve({
        ...profile, elite: 2, level: 80, module: { id: "uniequip_002_snhunt", level: 1 },
    }, tables);
    const source = placeOperator(battle(), create(parameters), [1, 1]);
    const reload = state => source.ref.get(state).action.actions.get("hunter/reload");
    const victim = target(source.state, [3, 1], { vitality: vitality(1000000) });
    let state = advanceUntil(victim.state, current => reload(current).execution !== null, 450);
    assert.equal(reload(state).state.count, 0);
    const began = reload(state).execution.startedAtTick;
    state = advanceTo(state, began + 48);
    assert.equal(reload(state).state.count, 0);
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
    state = step(state, []);
    assert.equal(reload(state).state.count, 2);
    assert.ok(source.ref.get(state).action.actions.get("normal-attack").execution);

    state = advanceUntil(state, current => reload(current).state.count === 1, 48);
    state = remove(state, victim.ref, { reason: "SCRIPT" });
    state = advanceUntil(state, current => reload(current).execution !== null, 48);
    state = advanceTo(state, reload(state).execution.startedAtTick + 49);
    assert.equal(reload(state).state.count, 2);
});

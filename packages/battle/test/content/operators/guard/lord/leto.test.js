// Contract: [Leto](../../../../../../../docs/content/operators/guard/lord/leto.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 5, skillIndex: 0, skillLevel: 10, trust: 100, module: null };

function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...placeOperator(battle(), create(parameters), [2, 1]),
        parameters,
    };
}

function student(state, tags, ready, accepts = true) {
    return spawn(state, {
        id: "student-example", hooks: Hooks.empty(),
        side: { value: "ALLY" }, tags: { groups: tags, filters: [] },
        vitality: vitality(1000),
        action: { speed: attribute(100, 20), interval: attribute(39), engagementAttack: null, definitions: [] },
        skill: { definition: {
            id: "example-skill", sp: {
                initial: ready ? 10 : 0, capacity: 10, recovery: { type: "NONE" },
                recoverySpeed: attribute(0), recoveryMultiplier: attribute(1)
            },
            initialize: state => ({ state, value: {} }),
            activation: { trigger: "MANUAL", startup: null, requirement: 10, cost: 10, ignoreRestrictions: [],
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                accepts: () => accepts,
            }
        } }
    }, [0,0]);
}

function enemy(state, position, layer = "GROUND") {
    return target(state, position, { layer: { type: layer } });
}

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

test("Leto's talent grants students attack speed during her skill, including late arrivals", () => {
    const host = setup();
    const ready = student(host.state, ["student"], true);
    const unrelated = student(ready.state, ["ursus"], true);
    let state = activate(unrelated.state, host.ref);
    assert.equal(resolveSpeed(ready.ref.get(state)), 124);
    assert.equal(resolveSpeed(unrelated.ref.get(state)), 100);
    const late = student(state, ["student"], true);
    assert.equal(resolveSpeed(late.ref.get(late.state)), 124);
    state = skill.finish(late.state, skill.ref(host.ref.get(late.state).skill.activation));
    assert.equal(resolveSpeed(ready.ref.get(state)), 100);
    assert.equal(resolveSpeed(late.ref.get(state)), 100);
});

test("Leto's S2 activates only eligible students while striking two targets at full power", () => {
    const host = setup({ skillIndex: 1 });
    const ready = student(host.state, ["student"], true);
    const notReady = student(ready.state, ["student"], false);
    const ineligible = student(notReady.state, ["student"], true, false);
    const unrelated = student(ineligible.state, ["ursus"], true);
    let state = activate(unrelated.state, host.ref);
    assert.ok(ready.ref.get(state).skill.activation);
    assert.equal(ready.ref.get(state).skill.sp.value, 0);
    assert.equal(ineligible.ref.get(state).skill.activation, null);
    assert.equal(notReady.ref.get(state).skill.activation, null);
    assert.equal(unrelated.ref.get(state).skill.activation, null);
    const newStudent = student(state, ["student"], true);
    state = newStudent.state;
    assert.equal(newStudent.ref.get(state).skill.activation, null);
    const first = enemy(state, [4, 1]);
    const second = enemy(first.state, [5, 1], "AIR");
    state = advanceUntil(second.state, current => second.ref.get(current).vitality.health.hp < 10000, 60);
    const damage = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(first.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    assert.ok(Math.abs(second.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.ok(ready.ref.get(state).skill.activation);
});

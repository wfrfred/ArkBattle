// Contract: [Content](../../../../../docs/architecture/content.md) and [Skill](../../../../../docs/architecture/skill.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step, isContentEvent } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveSpeed, setIntervalContribution } from "../../../../../dist/core/unit/capability/action/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceUntil } from "../../../../helpers/scenario.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const base = { elite: 2, level: 70, potential: 5, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_leto", level: 3 };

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
            activation: { trigger: "MANUAL", requirement: 10, cost: 10, ignoreRestrictions: [],
                initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
                accepts: () => accepts,
            }
        } }
    }, [0,0]);
}

function enemy(state, position, layer = "GROUND", blockable = false) {
    return target(state, position, {
        layer: { type: layer },
        ...(blockable ? { blockable: { volume: 1, restrictions: [] },
            locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } } } : {}),
    }, blockable ? { locomotion: { mode: "WALK" } } : {});
}

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

test("Leto's S2 activates eligible students only and grants talent during the skill to newly deployed students", () => {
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
    assert.equal(resolveSpeed(ready.ref.get(state)), 124);
    assert.equal(resolveSpeed(unrelated.ref.get(state)), 100);
    const newStudent = student(state, ["student"], true);
    state = newStudent.state;
    assert.equal(resolveSpeed(newStudent.ref.get(state)), 124);
    assert.equal(newStudent.ref.get(state).skill.activation, null);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(resolveSpeed(newStudent.ref.get(state)), 100);
    assert.equal(resolveSpeed(ready.ref.get(state)), 100);
    assert.ok(ready.ref.get(state).skill.activation);
});

test("Leto's S2 attacks two distinct ranged targets with no falloff; base attacks have 80% ranged scale", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [4, 1]);
    const second = enemy(first.state, [5, 1], "AIR");
    let state = activate(second.state, host.ref);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 35);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 12);
    assert.ok([...projectiles.all(state)].every(p => p.definition.id === "projectile_chr_leto_s2"));
    state = advanceUntil(state, current => second.ref.get(current).vitality.health.hp < 10000, 35);
    const damage = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(first.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    assert.ok(Math.abs(second.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    const normal = setup();
    const victim = enemy(normal.state, [4, 1], "AIR");
    state = step(update(victim.state, normal.ref, setIntervalContribution({
        id: "long-period", group: null, value: [modifier({ multiplier: 2 })],
    })), []);
    const normalStarted = state.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 35);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - normalStarted.tick, 30);
    state = advanceUntil(state, current => victim.ref.get(current).vitality.health.hp < 10000, 35);
    assert.ok(Math.abs(victim.ref.get(state).vitality.health.hp - (10000 - normal.parameters.attributes.attack * 0.8)) < 1e-8);
});

test("Leto S2 switches the running normal ranged swing and can use melee Combat for two targets", () => {
    const host = setup({ skillIndex: 1 });
    const air = enemy(host.state, [4, 1], "AIR");
    let state = step(air.state, []);
    const normal = host.ref.get(state).action.actions.get("normal-attack").execution;
    // Start a normal ranged swing, then add and block an enemy before S2.
    const ground = enemy(state, [2.5, 1], "GROUND", true);
    state = block(ground.state);
    assert.ok(host.ref.get(state).blocker.relations.some(r => r.blocked === ground.ref));
    state = update(state, host.ref, setIntervalContribution({
        id: "long-period", group: null, value: [modifier({ multiplier: 2 })],
    }));
    state = activate(state, host.ref);
    assert.equal(normal.ref.get(state), undefined);
    const started = state.events.find(e => isContentEvent(e, attackStarted));
    state = advanceUntil(state, current => current.events.some(e => e.type === "ACTION_RELEASED"), 50);
    assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick - started.tick, 34);
    const expected = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(air.ref.get(state).vitality.health.hp - (10000-expected)) < 1e-7);
    assert.ok(Math.abs(ground.ref.get(state).vitality.health.hp - (10000-expected)) < 1e-7);
    assert.equal(projectiles.all(state).toArray().length, 0);
});

test("Leto's student talent unlock and upgrades are distinct from the base module trait", () => {
    assert.equal(resolve({ ...base, elite: 0, level: 50, skillLevel: 4 }, tables).talentSpeed, 0);
    assert.equal(resolve({ ...base, potential: 1, module: { ...moduleY, level: 1 } }, tables).talentSpeed, 21);
    assert.equal(resolve({ ...base, potential: 1, module: { ...moduleY, level: 2 } }, tables).talentSpeed, 27);
    assert.equal(resolve({ ...base, module: moduleY }, tables).talentSpeed, 35);
});

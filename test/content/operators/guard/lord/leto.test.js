// Contract: [Content](../../../../../docs/architecture/content.md) and [Skill](../../../../../docs/architecture/skill.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/guard/lord/leto/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/leto/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 5, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_leto", level: 3 };

function setup(config = {}) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...spawn(battle(), create(parameters), [2, 1], {
            occupancy: { tile: [2, 1], direction: "RIGHT" },
            facing: { direction: "RIGHT" },
        }),
        parameters,
    };
}

function student(state, tags, ready, accepts = true) {
    return spawn(state, {
        id: "student-example", hooks: Hooks.empty(),
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "LORD", extraProfessions: [], groupTags: tags },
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
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(10000),
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        ...(blockable ? { blockable: { volume: 1, restrictions: [] },
            locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } } } : {}),
    }, position, blockable ? { locomotion: { mode: "WALK" } } : {});
}

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

function advance(state, ticks) {
    for (let i = 0; i < ticks; i++) state = step(state, []);
    return state;
}

test("Leto's S1 and talent combine attack and speed, module detects two enemies by tile on each Effect Tick", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    // Hit circles overlap the range, but the center rounds outside it.
    const outside = enemy(first.state, [5.55, 1]);
    let state = activate(outside.state, host.ref);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    assert.equal(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 1.45);
    const second = enemy(state, [4, 1], "AIR");
    assert.equal(resolveSpeed(host.ref.get(second.state)), 180);
    state = step(second.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    const module = effects.ref(effects.forHost(state, host.ref).find(effect => effect.definition.id === "lord/module-speed"));
    state = effects.setEnabled(state, module, false);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = effects.setEnabled(state, module, true);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    state = remove(state, second.ref, { reason: "RETREAT" });
    assert.equal(resolveSpeed(host.ref.get(state)), 192);
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 180);
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

test("Leto's module grants speed on the first Effect Tick with two enemies already in range", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    const second = enemy(first.state, [4, 1], "AIR");
    assert.equal(resolveSpeed(host.ref.get(second.state)), 100);
    const state = step(second.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 112);
});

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
    for (let i = 0; i < 35 && second.ref.get(state).vitality.health.hp === 10000; i++) state = step(state, []);
    const damage = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(first.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    assert.ok(Math.abs(second.ref.get(state).vitality.health.hp - (10000 - damage)) < 1e-8);
    const normal = setup();
    const victim = enemy(normal.state, [4, 1], "AIR");
    state = advance(victim.state, 30);
    assert.ok(Math.abs(victim.ref.get(state).vitality.health.hp - (10000 - normal.parameters.attributes.attack * 0.8)) < 1e-8);
});

test("Leto S2 switches the running normal ranged swing and can use melee Combat for two targets", () => {
    const host = setup({ skillIndex: 1 });
    const air = enemy(host.state, [4, 1], "AIR");
    let state = step(air.state, []);
    const normal = host.ref.get(state).action.actions.get("normal-attack").execution;
    assert.equal(normal.state.round.data.way, "RANGED");
    // Start a normal ranged swing, then add and block an enemy before S2.
    const ground = enemy(state, [2.5, 1], "GROUND", true);
    state = block(ground.state);
    assert.ok(host.ref.get(state).blocker.relations.some(r => r.blocked === ground.ref));
    state = activate(state, host.ref);
    assert.equal(normal.ref.get(state), undefined);
    state = step(state, []);
    const enhanced = host.ref.get(state).action.actions.get("leto/s2").execution;
    assert.equal(enhanced.state.round.data.way, "MELEE");
    assert.equal(enhanced.state.clock.timing.definition.triggers[0].offsetTicks, 14);
    for (let i=0; i<30 && air.ref.get(state).vitality.health.hp===10000; i++) state=step(state, []);
    const expected = host.parameters.attributes.attack * 2.15;
    assert.ok(Math.abs(air.ref.get(state).vitality.health.hp - (10000-expected)) < 1e-7);
    assert.ok(Math.abs(ground.ref.get(state).vitality.health.hp - (10000-expected)) < 1e-7);
    assert.equal(projectiles.all(state).toArray().length, 0);
});

test("Leto's legal elite, module and potential combinations resolve actual talent and hidden trait", () => {
    assert.equal(resolve({ ...base, elite: 0, level: 50, skillLevel: 4 }, tables).talentSpeed, 0);
    assert.equal(resolve({ ...base, potential: 1, module: { ...moduleY, level: 1 } }, tables).talentSpeed, 21);
    assert.equal(resolve({ ...base, potential: 1, module: { ...moduleY, level: 2 } }, tables).talentSpeed, 27);
    const stage3 = resolve({ ...base, module: moduleY }, tables);
    assert.equal(stage3.talentSpeed, 35);
    assert.equal(stage3.module.speed, 12);
    assert.equal(stage3.module.count, 2);
    assert.throws(() => resolve({ ...base, elite: 1, level: 70, skillLevel: 7, module: moduleY }, tables));
    assert.throws(() => resolve({ ...base, elite: 0, level: 50, skillLevel: 4, skillIndex: 1 }, tables));
});

test("LOR-Y counts living, present enemy-class, enemy-side units independently of attack eligibility", () => {
    const host = setup({ module: moduleY });
    const first = enemy(host.state, [3, 1]);
    const definition = {
        id: "enemy-marker", hooks: Hooks.empty(),
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
    };
    const marker = spawn(first.state, definition, [4, 1]);
    const friendlyEnemy = spawn(marker.state, {
        ...definition, vitality: vitality(1000),
        classification: { ...definition.classification, side: "ALLY" },
    }, [4, 1]);
    const hostileOperator = spawn(friendlyEnemy.state, {
        ...definition, vitality: vitality(1000),
        classification: {
            type: "OPERATOR", side: "ENEMY", profession: "GUARD", subProfession: "LORD",
            extraProfessions: [], groupTags: [],
        },
    }, [4, 1]);
    let state = step(hostileOperator.state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);

    const hidden = spawn(state, {
        ...definition, vitality: vitality(1000), presence: {},
        targetable: { category: "OBSTACLE", hatred: "ROUTE_DISTANCE", taunt: attribute(0), restrictions: [] },
    }, [4, 1]);
    state = effects.install(hidden.state, hidden.ref, invisible, {
        source: null, scopes: [], resistable: false,
        expiration: { type: "INFINITE" }, enabled: true,
    }).state;
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 112);

    state = update(state, hidden.ref, disappear());
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
    state = update(state, hidden.ref, appear([4, 1]));
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 112);

    state = remove(state, hidden.ref, { reason: "RETREAT" });
    state = step(state, []);
    assert.equal(resolveSpeed(host.ref.get(state)), 100);
});

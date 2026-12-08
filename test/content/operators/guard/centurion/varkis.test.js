// Contract: [Content](../../../../../docs/architecture/content.md) and [Resource](../../../../../docs/architecture/resource.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/guard/centurion/varkis/unit.js";
import { resolve } from "../../../../../dist/content/operators/guard/centurion/varkis/parameters.js";
import { isContentEvent, step } from "../../../../../dist/core/battle/index.js";
import { attackStarted } from "../../../../../dist/content/common/actions/event.js";
import * as damage from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../../dist/core/battle/resource/hp/healing/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { forHost, install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { setSpeedRange } from "../../../../../dist/core/unit/capability/action/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleY = { id: "uniequip_002_varkis", level: 3 };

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

function enemy(state, position, taunt = 0) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        classification: { type: "ENEMY", side: "ENEMY", rank: "NORMAL", filterTags: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        vitality: vitality(10000),
        layer: { type: "GROUND" }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
    }, position);
}

function setHpRatio(state, target, ratio) {
    const unit = target.get(state);
    const max = resolveMaxHp(unit.definition.vitality, unit.vitality);
    return applyAdjustment(state, { source: null, killer: null, target, delta: max * ratio - unit.vitality.health.hp }, null).state;
}

function heal(state, target, power) {
    const request = { source: null, target, parameters: { power, multiplier: 1 } };
    return healing.applyHealing(request, healing.calculateHealing(state, request, null), null).state;
}

function damageTarget(state, source, target, amount, type = "TRUE") {
    const request = {
        source, target, killer: source, attackType: "NORMAL", nature: "DAMAGE", applyWay: "MELEE", hitRecovery: true,
        parameters: { type, attack: { power: amount, multiplier: 1, addition: 0 }, ...(type === "PHYSICAL" ? { penetration: { fixed: 0, proportional: 0 } } : {}) },
    };
    return damage.applyDamage(request, damage.calculateDamage(state, request, null), null);
}

function barrierAmount(state, host) {
    return forHost(state, host).find(isBarrier)?.state.amount;
}

function activate(state, host) {
    state = skill.modify(state, host, host.get(state).skill.definition.activation.cost, false).state;
    return step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host }]);
}

function advance(state, ticks) {
    for (let i = 0; i < ticks; i++) state = step(state, []);
    return state;
}

test("Varkis S1 executes three individual attacks against each bound target with fresh talent HP comparisons", () => {
    const host = setup();
    const first = enemy(host.state, [3, 1]);
    const second = enemy(first.state, [3.1, 1]);
    let state = setHpRatio(second.state, host.ref, 0.6);
    state = setHpRatio(state, first.ref, 0.7);
    state = skill.modify(state, host.ref, 4, false).state;
    state = step(state, []);
    assert.ok(host.ref.get(state).skill.activation);
    const hits = [];
    for (let i = 0; i < 20; i++) {
        state = step(state, []);
        hits.push(...state.events.filter(e => e.type === "DAMAGE"));
    }
    const normal = host.parameters.attributes.attack * 1.35;
    assert.equal(hits.length, 6);
    assert.ok(Math.abs(hits[0].amount - normal) < 1e-7);
    assert.ok(Math.abs(hits[2].amount - normal * 1.1) < 1e-7);
    assert.ok(Math.abs(hits[4].amount - normal * 1.1) < 1e-7);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Varkis S1 binds its own hatred-priority targets before attack-start, unlike ordinary enumeration order", () => {
    const host = setup();
    const first = enemy(host.state, [3, 1], -1);
    const second = enemy(first.state, [3.1, 1]);
    const third = enemy(second.state, [3.2, 1], 1);
    const fourth = enemy(third.state, [3.3, 1], 2);

    const ordinary = step(fourth.state, []);
    assert.deepEqual(
        host.ref.get(ordinary).action.actions.get("normal-attack").execution.state.round.targets,
        [first.ref, second.ref, third.ref],
    );

    let state = skill.modify(fourth.state, host.ref, 4, false).state;
    state = step(state, []);
    const activation = state.events.findIndex(event => event.type === "SKILL_ACTIVATED");
    const start = state.events.findIndex(event => isContentEvent(event, attackStarted));
    assert.ok(activation >= 0 && start > activation);
    assert.equal(state.events[start].payload.targetUnitId, fourth.ref.id);
    const execution = host.ref.get(state).action.actions.get("normal-attack").execution;
    assert.deepEqual(execution.state.round.targets, [fourth.ref, third.ref, second.ref]);

    const hits = [];
    const releaseTicks = [];
    for (let i = 0; i < 20; i++) {
        state = step(state, []);
        hits.push(...state.events.filter(event => event.type === "DAMAGE"));
        const released = state.events.find(event => event.type === "ACTION_RELEASED");
        if (released !== undefined) {
            releaseTicks.push(released.tick - execution.startedAtTick);
        }
    }
    assert.deepEqual(hits.map(event => event.targetUnitId), [
        fourth.ref.id, third.ref.id, second.ref.id,
        fourth.ref.id, third.ref.id, second.ref.id,
        fourth.ref.id, third.ref.id, second.ref.id,
    ]);
    assert.deepEqual(releaseTicks, [14, 15, 16]);
    assert.equal(first.ref.get(state).vitality.health.hp, 10000);
});

test("Varkis drains every due S1 release in one high-speed tick against the bound targets", () => {
    const host = setup();
    const first = enemy(host.state, [3, 1]);
    const second = enemy(first.state, [3.1, 1]);
    let state = update(second.state, host.ref, setSpeedRange({ min: 600, max: 600 }));
    state = skill.modify(state, host.ref, 4, false).state;
    state = step(state, []);
    for (let i = 0; i < 5 && !state.events.some(e => e.type === "DAMAGE"); i++) state = step(state, []);
    const events = state.events.filter(e => e.type === "ACTION_RELEASED" || e.type === "DAMAGE");
    assert.deepEqual(events.map(e => e.type === "DAMAGE" ? e.targetUnitId : e.type),
        Array(3).fill(["ACTION_RELEASED", first.ref.id, second.ref.id]).flat());
    assert.ok(events.every(e => e.tick === events[0].tick));
    assert.notEqual(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Varkis's interrupted three-hit S1 stops pending hits and releases the activation", () => {
    const host = setup();
    const target = enemy(host.state, [3, 1]);
    let state = skill.modify(target.state, host.ref, 4, false).state;
    for(let i=0; i<20 && target.ref.get(state).vitality.health.hp===10000; i++) state=step(state, []);
    const remaining = target.ref.get(state).vitality.health.hp;
    assert.ok(remaining < 10000);
    assert.ok(host.ref.get(state).skill.activation);
    state = install(state, host.ref, stun, {
        source: target.ref, scopes: [], resistable: false, enabled: true,
        expiration: { type: "DURATION", duration: 40, remaining: 40, rate: [] },
    }).state;
    assert.equal(host.ref.get(state).skill.activation, null);
    state = advance(state, 20);
    assert.equal(target.ref.get(state).vitality.health.hp, remaining);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Varkis's global Minos talent affects newly deployed allies, then disappears on retreat", () => {
    const host = setup({ module: moduleY, potential: 5 });
    const minos = spawn(host.state, {
        id: "minos", hooks: Hooks.empty(),
        classification: { type: "OPERATOR", side: "ALLY", profession: "GUARD", subProfession: "INSTRUCTOR", extraProfessions: [], groupTags: ["minos"] },
        vitality: vitality(1000),
    }, [0,0]);
    const target = enemy(minos.state, [5,1]);
    let state = setHpRatio(target.state, minos.ref, 0.5);
    state = setHpRatio(state, target.ref, 0.5);
    const first = damageTarget(state, minos.ref, target.ref, 100);
    assert.ok(Math.abs(first.value.application.before.hp - first.value.application.after.hp - 118) < 1e-7);
    state = remove(first.state, host.ref, { reason: "RETREAT" });
    const after = damageTarget(state, minos.ref, target.ref, 100);
    assert.equal(after.value.application.before.hp - after.value.application.after.hp, 100);
});

test("Varkis S2 heals once before a multitarget hit; all ordinary healing overflow accumulates into a capped shield", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [3,1]);
    const second = enemy(first.state, [3.1,1]);
    let state = setHpRatio(second.state, host.ref, 0.5);
    state = setHpRatio(state, first.ref, 0.55);
    state = activate(state, host.ref);
    const max = host.parameters.attributes.maxHp;
    const attack = host.parameters.attributes.attack;
    for (let i = 0; i < 35 && first.ref.get(state).vitality.health.hp === 5500; i++) state = step(state, []);
    assert.ok(Math.abs(host.ref.get(state).vitality.health.hp - max * 0.58) < 1e-7);
    assert.ok(Math.abs(first.ref.get(state).vitality.health.hp - (5500 - attack * 2 * 1.1)) < 1e-7);
    assert.ok(Math.abs(second.ref.get(state).vitality.health.hp - (10000 - attack * 2)) < 1e-7);
    assert.ok(Math.abs(barrierAmount(state, host.ref)) < 1e-8);
    state = heal(state, host.ref, max * 3);
    assert.equal(barrierAmount(state, host.ref), max);
    const absorbed = damageTarget(state, null, host.ref, 250);
    state = absorbed.state;
    assert.equal(absorbed.value.type, "CANCELLED");
    assert.equal(barrierAmount(state, host.ref), max - 250);
    state = skill.finish(state, skill.ref(host.ref.get(state).skill.activation));
    state = heal(state, host.ref, 250);
    assert.equal(barrierAmount(state, host.ref), max - 250);
    state = advance(state, 30);
    assert.equal(barrierAmount(state, host.ref), max - 350);
});

test("Varkis's full-HP self-heal creates one shield increment per attack, and retreat clears it", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [3, 1]);
    const second = enemy(first.state, [3.1, 1]);
    let state = activate(second.state, host.ref);
    for (let i = 0; i < 35 && first.ref.get(state).vitality.health.hp === 10000; i++) state = step(state, []);
    const expected = host.parameters.attributes.maxHp * 0.08;
    assert.ok(Math.abs(barrierAmount(state, host.ref) - expected) < 1e-7);
    assert.ok(state.events.some(e => e.type === "HEAL" && e.targetUnitId === host.ref.id && e.amount === 0));
    assert.ok(state.events.findIndex(e => e.type === "HEAL") < state.events.findIndex(e => e.type === "DAMAGE"));
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(forHost(state, host.ref).toArray().length, 0);
});

test("Varkis module protects only physical damage above half HP and updates the talent across stages", () => {
    const host = setup({ module: moduleY });
    const source = enemy(host.state, [5,1]);
    let state = damageTarget(source.state, source.ref, host.ref, 1000, "PHYSICAL").state;
    const expected = (1000 - host.parameters.attributes.defense) * 0.8;
    assert.ok(Math.abs(host.ref.get(state).vitality.health.hp - (host.parameters.attributes.maxHp - expected)) < 1e-7);
    state = setHpRatio(state, host.ref, 0.5);
    const second = damageTarget(state, source.ref, host.ref, 1000, "PHYSICAL");
    assert.ok(Math.abs(second.value.application.before.hp - second.value.application.after.hp - (1000 - host.parameters.attributes.defense)) < 1e-7);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 1 } }, tables).talentScale, 1.1);
    assert.equal(resolve({ ...base, module: { ...moduleY, level: 2 } }, tables).talentScale, 1.13);
    assert.equal(resolve({ ...base, module: moduleY, potential: 5 }, tables).talentScale, 1.18);
    assert.throws(() => resolve({ ...base, elite: 0, level: 50, skillLevel: 4, skillIndex: 1 }, tables));
    assert.throws(() => resolve({ ...base, elite: 1, level: 70, skillLevel: 7, module: moduleY }, tables));
});

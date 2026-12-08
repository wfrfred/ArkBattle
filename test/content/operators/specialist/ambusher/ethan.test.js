// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { advanceActions } from "../../../../../dist/core/battle/step.js";
import { bind } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import * as presence from "../../../../../dist/core/unit/capability/presence/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";

const tables = await loadTables();
const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ethan", level: 3 };
const build = overrides => resolve({ ...profile, ...overrides }, tables);
const setup = (configuration = {}, state = battle([], { rngState: 7 }), position = [2,1]) =>
    spawn(state, create(build(configuration)), position, { occupancy: { tile: position, direction: "RIGHT" }, facing: { direction: "RIGHT" } });
function enemy(state, position, layer = "GROUND", resistance = 0) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        layer: { type: layer }, targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        hitbox: { shape: { type: "CIRCLE", radius: 0.1, offset: [0, 0] } },
        vitality: vitality(10000, { resistance: attribute(resistance) }),
        presence: {},
        locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    }, position, { locomotion: { mode: "WALK" } });
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const moveSpeed = (state, ref) => {
    const unit = ref.get(state);
    return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
};
const approximate = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
const bound = (state, ref) => effects.forHost(state, ref).some(effect => effect.definition === bind && effect.lifecycle === "ACTIVE");

test("Ethan resolves branch evasion and taunt, skill unlocks, and both module talent upgrades", () => {
    const initial = build({ elite: 0, level: 45, skillLevel: 4 });
    assert.equal(initial.talent, null);
    assert.equal(initial.attributes.taunt, -1);
    assert.equal(initial.dodgeChance, 0.5);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.bindTicks, 60);
    for (const level of [1,2,3]) {
        const resolved = build({ module: { ...moduleX, level } });
        assert.equal(resolved.slowScale, 0.8);
        assert.deepEqual(resolved.talent, { chance: level === 3 ? 0.28 : 0.25, bindTicks: level === 1 ? 90 : 105 });
    }
    assert.throws(() => build({ elite: 0, level: 45, skillIndex: 1, skillLevel: 4 }));
    assert.throws(() => build({ level: 39, module: moduleX }));
    assert.throws(() => build({ trust: 0, module: moduleX }));
});

test("branch evades physical and Arts independently of being untargetable, and taunt is -1", () => {
    const { state, ref: host } = setup();
    assert.equal(resolveTaunt(state, host.get(state)), -1);
    assert.equal(host.get(state).targetable.restrictions.length, 0);
    for (const type of ["PHYSICAL", "ARTS"]) {
        const result = damage(state, { source: null, target: host, parameters: parameters(1000, type) });
        assert.equal(result.value.received.reason, "MISS");
    }
    assert.equal(damage(state, { source: null, target: host, parameters: parameters(100, "TRUE") }).value.application.hpLoss, 100);
});

test("S2 buffs attacks to every bound ground target and samples talent individually at the upgraded chance", () => {
    const configuration = { skillIndex: 1, module: moduleX };
    const { state: initial, ref: host } = setup(configuration);
    const attack = resolveAttack(initial, host.get(initial));
    let state = skills.modify(initial, host, 25, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    approximate(resolveAttack(state, host.get(state)), attack * 1.7);
    const targets = [];
    for (const position of [[1,1], [2,1], [3,1]]) {
        const spawned = enemy(state, position);
        state = spawned.state;
        targets.push(spawned.ref);
    }
    const air = enemy(state, [3,1], "AIR");
    state = air.state;
    state = advanceActions(state);
    const late = enemy(state, [4,1]);
    state = late.state;
    for (let tick = 1; tick <= 19; tick++) state = advanceActions({ ...state, tick });
    for (const target of targets) approximate(hp(state, target), 10000 - attack * 1.7);
    assert.equal(hp(state, air.ref), 10000);
    assert.equal(hp(state, late.ref), 10000);
    assert.deepEqual(targets.map(target => bound(state, target)), [true, true, false]);
    for (let tick = 20; tick <= 124; tick++) state = effects.advance({ ...state, tick });
    assert.deepEqual(targets.map(target => bound(state, target)), [false, false, false]);
    state = skills.advance({ ...state, tick: 900 }, host);
    assert.equal(resolveAttack(state, host.get(state)), attack);
});

test("S1 poison waits its first second, refreshes without multiplying or changing pulse phase, and outlives Ethan", () => {
    const { state: initial, ref: host } = setup();
    const target = enemy(initial, [3,1], "GROUND", 50);
    let state = target.state;
    for (let tick = 0; tick <= 160; tick++) {
        state = effects.advance({ ...state, tick });
        state = advanceActions(state);
    }
    const damageEvents = current => current.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === target.ref.id);
    const direct = damageEvents(state).filter(event => event.damageType === "PHYSICAL");
    assert.equal(direct.length, 2);
    const first = direct[0].tick;
    assert.deepEqual(damageEvents(state).filter(event => event.damageType === "ARTS").map(event => [event.tick - first, event.amount]), [[30,50],[60,50],[90,50],[120,50]]);
    const poison = effects.forHost(state, target.ref).filter(effect => effect.definition.id === "ethan/poison").toArray();
    assert.equal(poison.length, 1);
    assert.equal(poison[0].expiration.tick, direct[1].tick + 120);
    state = remove(state, host, { reason: "RETREAT" });
    for (let tick = 161; tick <= 270; tick++) state = effects.advance({ ...state, tick });
    assert.deepEqual(damageEvents(state).filter(event => event.damageType === "ARTS").map(event => event.amount), [50,50,50,50,50,50,50]);
    assert.equal(effects.forHost(state, target.ref).some(effect => effect.definition.id === "ethan/poison"), false);
});

test("AMB-X applies independent move-speed factors, drops the child when target leaves, and cleans only its own source", () => {
    const first = setup({ module: moduleX });
    const target = enemy(first.state, [3,1]);
    let state = effects.advance({ ...target.state, tick: 1 });
    approximate(moveSpeed(state, target.ref), 0.8);
    const second = setup({ module: moduleX }, state, [3,1]);
    state = second.state;
    approximate(moveSpeed(state, target.ref), 0.64);
    state = remove(state, first.ref, { reason: "RETREAT" });
    approximate(moveSpeed(state, target.ref), 0.8);
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([6,1]));
    state = effects.advance({ ...state, tick: 2 });
    approximate(moveSpeed(state, target.ref), 1);
    state = update(state, target.ref, presence.disappear());
    state = update(state, target.ref, presence.appear([4,1]));
    state = effects.advance({ ...state, tick: 3 });
    approximate(moveSpeed(state, target.ref), 0.8);
    state = remove(state, second.ref, { reason: "RETREAT" });
    approximate(moveSpeed(state, target.ref), 1);
});

test("Ethan's ordinary attack and AMB-X aura follow the same current attack range", () => {
    const { state: initial, ref: host } = setup({ module: moduleX });
    const target = enemy(initial, [5, 1]);
    let state = effects.advance(target.state);
    state = advanceActions(state);
    approximate(moveSpeed(state, target.ref), 1);
    assert.equal(host.get(state).action.actions.get("normal-attack").execution, null);

    state = update(state, host, setTiles([[3, 0]]));
    state = effects.advance({ ...state, tick: 1 });
    approximate(moveSpeed(state, target.ref), 0.8);
    state = advanceActions(state);
    assert.deepEqual(host.get(state).action.actions.get("normal-attack").execution.state.round.targets, [target.ref]);

    state = update(state, host, setTiles([]));
    state = effects.advance({ ...state, tick: 2 });
    approximate(moveSpeed(state, target.ref), 1);
});

test("AMB-X repairs missing children without replacing retained ones and attaches in candidate order", () => {
    const first = setup({ module: moduleX });
    const incoming = enemy(first.state, [6,1]);
    const missing = enemy(incoming.state, [2,1]);
    const retained = enemy(missing.state, [3,1]);
    const leaving = enemy(retained.state, [4,1]);
    let state = effects.advance(leaving.state);
    const child = (state, target) => effects.forHost(state, target).find(effect => effect.definition.id === "ambusher/module-slow");
    const missingChild = child(state, missing.ref);
    const retainedChild = child(state, retained.ref);
    const leavingChild = child(state, leaving.ref);

    state = effects.remove(state, missingChild.ref);
    state = update(state, incoming.ref, presence.disappear());
    state = update(state, incoming.ref, presence.appear([2,1]));
    state = update(state, leaving.ref, presence.disappear());
    state = update(state, leaving.ref, presence.appear([6,1]));
    state = effects.advance({ ...state, tick: 1 });

    const incomingChild = child(state, incoming.ref);
    const repairedChild = child(state, missing.ref);
    assert.notEqual(repairedChild.ref, missingChild.ref);
    assert.equal(child(state, retained.ref).ref, retainedChild.ref);
    assert.equal(leavingChild.ref.get(state), undefined);
    assert.ok(incomingChild.id < repairedChild.id);

    state = effects.advance({ ...state, tick: 2 });
    for (const [target, expected] of [[incoming.ref, incomingChild], [missing.ref, repairedChild], [retained.ref, retainedChild]]) {
        assert.equal(child(state, target).ref, expected.ref);
        approximate(moveSpeed(state, target), 0.8);
    }
    approximate(moveSpeed(state, leaving.ref), 1);
});

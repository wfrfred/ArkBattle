// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import { create } from "../../../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { bind } from "../../../../../dist/core/effects/abnormal/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { battle } from "../../../../helpers/battle.js";
import { placeOperator, target, advanceTo, near } from "../../../../helpers/scenario.js";

const profile = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleX = { id: "uniequip_002_ethan", level: 3 };
const build = overrides => resolve({ ...profile, ...overrides }, tables);
const setup = (configuration = {}) =>
    placeOperator(battle([], { rngState: 7 }), create(build(configuration)), [2,1]);
function enemy(state, position, layer = "GROUND", resistance = 0) {
    return target(state, position, {
        layer: { type: layer },
        vitality: vitality(10000, { resistance: attribute(resistance) }),
        locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 } },
    }, { locomotion: { mode: "WALK" } });
}
const hp = (state, ref) => ref.get(state).vitality.health.hp;
const bound = (state, ref) => effects.forHost(state, ref).some(effect => effect.definition === bind && effect.lifecycle === "ACTIVE");

test("Ethan resolves elite and module bind upgrades", () => {
    const initial = build({ elite: 0, level: 45, skillLevel: 4 });
    assert.equal(initial.talent, null);
    assert.equal(build({ elite: 1, level: 60, skillLevel: 7 }).talent.bindTicks, 60);
    for (const level of [1,2,3]) {
        const resolved = build({ module: { ...moduleX, level } });
        assert.deepEqual(resolved.talent, { chance: level === 3 ? 0.28 : 0.25, bindTicks: level === 1 ? 90 : 105 });
    }
});

test("S2 buffs attacks to every bound ground target and samples talent individually at the upgraded chance", () => {
    const configuration = { skillIndex: 1, module: moduleX };
    const { state: initial, ref: host } = setup(configuration);
    const attack = resolveAttack(initial, host.get(initial));
    let state = skills.modify(initial, host, 25, false).state;
    state = skills.activate(state, skills.ref(host.get(state).skill), null).state;
    near(resolveAttack(state, host.get(state)), attack * 1.7);
    const targets = [];
    for (const position of [[1,1], [2,1], [3,1]]) {
        const spawned = enemy(state, position);
        state = spawned.state;
        targets.push(spawned.ref);
    }
    const air = enemy(state, [3,1], "AIR");
    state = air.state;
    state = step(state, []);
    const late = enemy(state, [4,1]);
    state = late.state;
    state = advanceTo(state, 20);
    for (const target of targets) near(hp(state, target), 10000 - attack * 1.7);
    assert.equal(hp(state, air.ref), 10000);
    assert.equal(hp(state, late.ref), 10000);
    assert.deepEqual(targets.map(target => bound(state, target)), [true, true, false]);
    state = update(state, host, setTiles([]));
    state = advanceTo(state, 124);
    assert.deepEqual(targets.map(target => bound(state, target)), [true, true, false]);
    state = advanceTo(state, 125);
    assert.deepEqual(targets.map(target => bound(state, target)), [false, false, false]);
    state = advanceTo(state, 900);
    near(resolveAttack(state, host.get(state)), attack * 1.7);
    state = advanceTo(state, 901);
    assert.equal(resolveAttack(state, host.get(state)), attack);
});

test("S1 poison waits its first second, refreshes without multiplying or changing pulse phase, and outlives Ethan", () => {
    const { state: initial, ref: host } = setup();
    const target = enemy(initial, [3,1], "GROUND", 50);
    let state = target.state;
    const events = [];
    while (state.tick <= 160) {
        state = step(state, []);
        events.push(...state.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === target.ref.id));
    }
    const direct = events.filter(event => event.damageType === "PHYSICAL");
    assert.equal(direct.length, 2);
    const first = direct[0].tick;
    assert.deepEqual(events.filter(event => event.damageType === "ARTS").map(event => [event.tick - first, event.amount]), [[30,50],[60,50],[90,50],[120,50]]);
    const poison = effects.forHost(state, target.ref).filter(effect => effect.definition.id === "ethan/poison").toArray();
    assert.equal(poison.length, 1);
    assert.equal(poison[0].expiration.tick, direct[1].tick + 120);
    state = remove(state, host, { reason: "RETREAT" });
    while (state.tick <= 270) {
        state = step(state, []);
        events.push(...state.events.filter(event => event.type === "DAMAGE" && event.targetUnitId === target.ref.id));
    }
    assert.deepEqual(events.filter(event => event.damageType === "ARTS").map(event => [event.tick - first, event.amount]),
        [[30,50],[60,50],[90,50],[120,50],[150,50],[180,50],[210,50]]);
    assert.equal(effects.forHost(state, target.ref).some(effect => effect.definition.id === "ethan/poison"), false);
});

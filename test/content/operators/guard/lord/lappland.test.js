// Contract: [Content](../../../../../docs/architecture/content.md), [Resource](../../../../../docs/architecture/resource.md), [Skill](../../../../../docs/architecture/skill.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/guard/lord/lappland/parameters.js";
import { create } from "../../../../../dist/content/operators/guard/lord/lappland/unit.js";
import { targetFormula, createRequest, calculateDamage, applyDamage } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { advance as block } from "../../../../../dist/core/battle/blocking/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isSilenced, silenceImmunity } from "../../../../../dist/core/effects/abnormal/index.js";
import { fragile } from "../../../../../dist/core/effects/protection/damage.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skill from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { remove } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 80, potential: 1, skillIndex: 0, skillLevel: 10, trust: 100, module: null };
const moduleX = level => ({ id: "uniequip_002_whitew", level });

function setup(config = {}, rngState = 7) {
    const parameters = resolve({ ...base, ...config }, tables);
    return {
        ...spawn(battle([], { rngState }), create(parameters), [2, 1], {
            occupancy: { tile: [2, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" },
        }),
        parameters,
    };
}

function enemy(state, position, { blockable = false, layer = "GROUND", hooks = Hooks.empty() } = {}) {
    return spawn(state, {
        id: "enemy", hooks,
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(0, -2, 2), restrictions: [] },
        vitality: vitality(100000, { defense: attribute(100), resistance: attribute(20) }),
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        ...(blockable ? {
            blockable: { volume: 1, restrictions: [] },
            locomotion: { halfBodyWidth: 0, speed: attribute(1), steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } },
        } : {}),
    }, position, blockable ? { locomotion: { mode: "WALK" } } : {});
}

function until(state, predicate, limit = 100) {
    for (let i = 0; i < limit; i++) {
        state = step(state, []);
        if (predicate(state)) return state;
    }
    assert.fail("expected combat result did not occur");
}

function advanceTo(state, tick) {
    while (state.tick < tick) state = step(state, []);
    return state;
}

function damage(state) {
    return state.events.filter(event => event.type === "DAMAGE");
}

function hit(state) {
    return until(state, current => damage(current).length > 0);
}

function fill(state, host) {
    const s = host.get(state).skill;
    return skill.modify(state, host, s.definition.activation.cost, false).state;
}

function hp(state, host) {
    return host.get(state).vitality.health.hp;
}

function near(actual, expected) {
    assert.ok(Math.abs(actual - expected) < 1e-7, `actual ${actual}, expected ${expected}`);
}

function receive(state, target, type, power = 2000) {
    const request = createRequest({
        source: null, target, applyWay: "NONE", parameters: { type, attack: { power } },
    });
    return applyDamage(request, calculateDamage(state, request, null), null);
}

test("Lappland resolves all talent and module tiers and rejects unavailable selections", () => {
    const e0 = resolve({ ...base, elite: 0, level: 50, skillLevel: 4 }, tables);
    assert.equal(e0.silenceTicks, 0);
    assert.equal(e0.artsScale, 0);
    assert.equal(e0.fragile, null);
    assert.equal(e0.skill.cost, 37);
    assert.equal(e0.skill.dodge, 0.25);
    const e1 = resolve({ ...base, elite: 1, level: 70, potential: 5, skillLevel: 7 }, tables);
    assert.equal(e1.silenceTicks, 60);
    assert.equal(resolve(base, tables).silenceTicks, 150);
    assert.equal(resolve({ ...base, potential: 5 }, tables).silenceTicks, 180);
    const tier1 = resolve({ ...base, module: moduleX(1) }, tables);
    assert.equal(tier1.artsScale, 0.1);
    assert.equal(tier1.fragile, null);
    const tier2 = resolve({ ...base, module: moduleX(2) }, tables);
    near(tier2.fragile.ratio, 0.04);
    assert.equal(tier2.silenceTicks, 180);
    assert.equal(tier2.fragile.durationTicks, 180);
    const tier3 = resolve({ ...base, module: moduleX(3), potential: 5, skillIndex: 1 }, tables);
    near(tier3.fragile.ratio, 0.08);
    assert.equal(tier3.silenceTicks, 210);
    assert.equal(tier3.fragile.durationTicks, 210);
    assert.equal(tier3.skill.durationTicks, 600);
    assert.equal(tier3.skill.cost, 17);
    assert.deepEqual(tier3.skill.sp.recovery, { type: "ACTION", amount: 1 });
    assert.throws(() => resolve({ ...base, elite: 0, level: 50, skillIndex: 1, skillLevel: 1 }, tables), /locked/);
    assert.throws(() => resolve({ ...base, module: moduleX(4) }, tables), /module level/);
    assert.throws(() => resolve({ ...base, module: { id: "uniequip_001_whitew", level: 1 } }, tables), /unsupported module/);
});

test("Normal ranged physical attack grants SP once at release, silence only on impact and after source retreat", () => {
    const host = setup();
    const target = enemy(host.state, [4, 1], { layer: "AIR" });
    let state = step(target.state, []);
    const execution = host.ref.get(state).action.actions.get("normal-attack").execution;
    state = until(state, current => [...projectiles.all(current)].length === 1);
    assert.equal(state.events.find(event => event.type === "ACTION_RELEASED").tick - execution.startedAtTick, 18);
    assert.equal(host.ref.get(state).skill.sp.value, 1);
    assert.equal(isSilenced(state, target.ref), false);
    assert.equal(hp(state, target.ref), 100000);
    const [bolt] = projectiles.all(state);
    assert.equal(bolt.definition.id, "projectile_whitew_atk");
    state = step(state, []);
    near(bolt.ref.get(state).position[0] - bolt.position[0], 10 / 30);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = hit(state);
    near(damage(state)[0].amount, host.parameters.attributes.attack * 0.8 - 100);
    assert.equal(damage(state)[0].damageType, "PHYSICAL");
    assert.equal(isSilenced(state, target.ref), true);
    const expiresAt = damage(state)[0].tick + host.parameters.silenceTicks;
    state = advanceTo(state, expiresAt);
    assert.equal(isSilenced(state, target.ref), true);
    assert.equal(isSilenced(step(state, []), target.ref), false);
});

test("Normal melee prioritizes blocked target and does not apply ranged penalty", () => {
    const host = setup();
    const air = enemy(host.state, [4, 1], { layer: "AIR" });
    const ground = enemy(air.state, [2.5, 1], { blockable: true });
    const state = hit(block(ground.state));
    near(hp(state, ground.ref), 100000 - (host.parameters.attributes.attack - 100));
    assert.equal(hp(state, air.ref), 100000);
    assert.equal([...projectiles.all(state)].length, 0);
    assert.equal(isSilenced(state, ground.ref), true);
});

test("S1 activates automatically at attack SP threshold, increases attack indefinitely and dodges only physical damage", () => {
    const host = setup();
    assert.deepEqual(host.ref.get(host.state).definition.action.definitions.map(action => action.id), ["normal-attack"]);
    const target = enemy(host.state, [4, 1]);
    let state = skill.modify(target.state, host.ref, host.parameters.skill.cost - 1, false).state;
    state = until(state, current => host.ref.get(current).skill.sp.value === host.parameters.skill.cost);
    const before = host.ref.get(state).action.actions.get("normal-attack");
    state = step(state, []);
    const after = host.ref.get(state).action.actions.get("normal-attack");
    assert.equal(after.execution.ref, before.execution.ref);
    assert.equal(after.cooldown.readyAtTick, before.cooldown.readyAtTick);
    const activation = host.ref.get(state).skill.activation;
    assert.equal(activation.duration.type, "INFINITE");
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack * 1.7);
    assert.equal(receive(state, host.ref, "PHYSICAL").value.received.reason, "MISS");
    const arts = receive(state, host.ref, "ARTS");
    assert.equal(arts.value.type, "APPLIED");
    assert.ok(hp(arts.state, host.ref) < hp(state, host.ref));
    state = skill.cancel(state, skill.ref(activation), "INTERRUPTED");
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
    assert.equal(effects.forHost(state, host.ref).some(effect => effect.definition.id === "protection/dodge"), false);
    assert.equal(receive(state, host.ref, "PHYSICAL").value.type, "APPLIED");
});

test("S2 uses two distinct targets, Arts and full ranged power; mode ends after duration", () => {
    const host = setup({ skillIndex: 1 });
    const first = enemy(host.state, [3, 1], { layer: "AIR" });
    const second = enemy(first.state, [3, 2]);
    const third = enemy(second.state, [4, 1]);
    let state = step(fill(third.state, host.ref), []);
    const activation = host.ref.get(state).skill.activation;
    const expiresAt = activation.startedAtTick + host.parameters.skill.durationTicks;
    const execution = host.ref.get(state).action.actions.get("lappland/wolf-soul").execution;
    state = until(state, current => [...projectiles.all(current)].length === 2);
    assert.equal(state.events.find(event => event.type === "ACTION_RELEASED").tick - execution.startedAtTick, 17);
    const bolts = [...projectiles.all(state)];
    assert.ok(bolts.every(bolt => bolt.definition.id === "projectile_whitew_s2" && bolt.state.snapshot.way === "RANGED"));
    assert.equal(new Set(bolts.map(bolt => bolt.state.target)).size, 2);
    state = step(state, []);
    for (const bolt of bolts) {
        const position = bolt.ref.get(state).position;
        near(Math.hypot(position[0] - bolt.position[0], position[1] - bolt.position[1]), 6 / 30);
    }
    state = until(state, current => [first, second, third].filter(target => hp(current, target.ref) < 100000).length === 2);
    const struck = [first, second, third].filter(target => hp(state, target.ref) < 100000);
    for (const target of struck) {
        near(100000 - hp(state, target.ref), host.parameters.attributes.attack * 2.2 * 0.8);
        assert.equal(isSilenced(state, target.ref), true);
    }
    assert.equal(host.ref.get(state).skill.sp.value, 0);
    for (const target of [first, second, third]) state = remove(state, target.ref, { reason: "RETREAT" });
    state = advanceTo(state, expiresAt);
    assert.ok(host.ref.get(state).skill.activation);
    state = step(state, []);
    assert.equal(host.ref.get(state).skill.activation, null);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
    const next = enemy(state, [4, 1], { layer: "AIR" });
    state = hit(next.state);
    assert.equal(damage(state)[0].damageType, "PHYSICAL");
    near(damage(state)[0].amount, host.parameters.attributes.attack * 0.8 - 100);
});

test("S2 Combat directly hits both the blocked primary and the unblocked ranged target with MELEE", () => {
    const ways = [];
    const hooks = Hooks.empty().set(targetFormula, {
        id: "observe-way", priority: 0,
        invoke(state, { request }, value) {
            ways.push([request.target, request.applyWay]);
            return { state, value };
        },
    });
    const host = setup({ skillIndex: 1 });
    const air = enemy(host.state, [4, 1], { layer: "AIR", hooks });
    const blocked = enemy(air.state, [2.5, 1], { blockable: true, hooks });
    let state = block(blocked.state);
    assert.deepEqual(host.ref.get(state).blocker.relations.map(relation => relation.blocked), [blocked.ref]);
    state = step(fill(state, host.ref), []);
    const execution = host.ref.get(state).action.actions.get("lappland/wolf-soul").execution;
    state = hit(state);
    assert.equal(state.events.find(event => event.type === "ACTION_RELEASED").tick - execution.startedAtTick, 16);
    assert.equal([...projectiles.all(state)].length, 0);
    assert.deepEqual(ways, [[blocked.ref, "MELEE"], [air.ref, "MELEE"]]);
    assert.deepEqual(damage(state).map(event => event.damageType), ["ARTS", "ARTS"]);
    near(100000 - hp(state, blocked.ref), host.parameters.attributes.attack * 2.2 * 0.8);
    near(100000 - hp(state, air.ref), host.parameters.attributes.attack * 2.2 * 0.8);
});

test("LOR-X addition precedes main damage and independent fragile works through silence immunity", () => {
    const host = setup({ module: moduleX(3) });
    const target = enemy(host.state, [4, 1]);
    let state = effects.install(target.state, target.ref, silenceImmunity, {
        source: null, scopes: [], resistable: false, expiration: { type: "INFINITE" }, enabled: true,
    }).state;
    state = hit(state);
    assert.equal(isSilenced(state, target.ref), false);
    assert.deepEqual(damage(state).map(event => event.damageType), ["ARTS", "PHYSICAL"]);
    const attack = host.parameters.attributes.attack;
    near(damage(state)[0].amount, attack * 0.1 * 0.8 * 1.08);
    near(damage(state)[1].amount, (attack * 0.8 - 100) * 1.08);
    state = remove(state, host.ref, { reason: "RETREAT" });
    near(receive(state, target.ref, "TRUE", 100).value.received.amount, 108);
    state = effects.install(state, target.ref, fragile(0.2), {
        source: null, scopes: [], resistable: false, expiration: { type: "DEADLINE", tick: state.tick + 5 }, enabled: true,
    }).state;
    near(receive(state, target.ref, "TRUE", 100).value.received.amount, 120);
    state = until(state, current => !effects.forHost(current, target.ref).some(effect => effect.definition.group?.priority === 0.2));
    near(receive(state, target.ref, "TRUE", 100).value.received.amount, 108);
    state = until(state, current => !effects.forHost(current, target.ref).some(effect => effect.definition.id === "damage/fragile"), 180);
    near(receive(state, target.ref, "TRUE", 100).value.received.amount, 100);
});

test("Mode switching cancels an unreleased normal swing but preserves released S2 projectiles", () => {
    const host = setup({ skillIndex: 1, module: moduleX(1) });
    const first = enemy(host.state, [4, 1]);
    const second = enemy(first.state, [3, 2]);
    let state = step(second.state, []);
    const before = host.ref.get(state).action.actions;
    const normal = before.get("normal-attack").execution;
    assert.equal(before.get("lappland/wolf-soul").execution, null);
    state = step(fill(state, host.ref), []);
    const after = host.ref.get(state).action.actions;
    const wolves = after.get("lappland/wolf-soul").execution;
    assert.ok(wolves);
    assert.equal(after.get("normal-attack").execution, null);
    assert.equal(normal.ref.get(state), undefined);
    state = until(state, current => [...projectiles.all(current)].length === 2);
    assert.ok([...projectiles.all(state)].every(projectile => projectile.state.snapshot.type === "ARTS"));
    const activation = skill.ref(host.ref.get(state).skill.activation);
    state = skill.finish(state, activation);
    assert.equal(wolves.ref.get(state), undefined);
    assert.equal(host.ref.get(state).action.actions.get("normal-attack").cooldown.readyAtTick, state.tick);
    assert.equal([...projectiles.all(state)].length, 2);
    near(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
    state = step(state, []);
    assert.ok(host.ref.get(state).action.actions.get("normal-attack").execution);
    assert.equal(host.ref.get(state).action.actions.get("lappland/wolf-soul").execution, null);
    state = until(state, current => hp(current, first.ref) < 100000);
    assert.deepEqual(damage(state).map(event => event.damageType), ["ARTS", "ARTS"]);
    near(damage(state)[0].amount, host.parameters.attributes.attack * 0.1 * 0.8);
    // Damage classification belongs to the released attack; live power follows the Lord impact contract.
    near(damage(state)[1].amount, host.parameters.attributes.attack * 0.8);

    const inactive = host.ref.get(state).action.actions.get("lappland/wolf-soul");
    assert.ok(inactive.cooldown.readyAtTick > state.tick);
    state = step(fill(state, host.ref), []);
    const reactivated = host.ref.get(state).action.actions;
    assert.ok(reactivated.get("lappland/wolf-soul").execution);
    assert.equal(reactivated.get("normal-attack").execution, null);
});

test("Repeated hits preserve silence until the latest hit's deadline", () => {
    const host = setup();
    const target = enemy(host.state, [4, 1]);
    let state = hit(target.state);
    const firstDeadline = damage(state)[0].tick + host.parameters.silenceTicks;
    state = hit(state);
    const secondDeadline = damage(state)[0].tick + host.parameters.silenceTicks;
    assert.ok(secondDeadline > firstDeadline);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceTo(state, firstDeadline + 1);
    assert.equal(isSilenced(state, target.ref), true);
    state = advanceTo(state, secondDeadline);
    assert.equal(isSilenced(state, target.ref), true);
    assert.equal(isSilenced(step(state, []), target.ref), false);
});

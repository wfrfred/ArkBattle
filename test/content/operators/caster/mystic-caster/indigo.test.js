// Contract: [Content](../../../../../docs/architecture/content.md), [Effect](../../../../../docs/architecture/effect.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { resolve } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import { create } from "../../../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import { activate, caster, enemy, profile, until } from "../caster-helpers.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import { setTiles } from "../../../../../dist/core/unit/capability/range/index.js";
import { remove as removeUnit, setHook, update } from "../../../../../dist/core/unit/index.js";
import { install, forHost, remove } from "../../../../../dist/core/effect/index.js";
import { bind, disarm } from "../../../../../dist/core/effects/abnormal/index.js";
import { next } from "../../../../../dist/core/common/rng.js";
import { targetFormula } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { step } from "../../../../../dist/core/battle/index.js";

const tables = await loadTables();
const moduleX = { id: "uniequip_002_indigo", level: 3 };

test("Indigo's stored energy survives an interrupted windup and S1 releases all four module charges at its current scale", () => {
    const p = resolve({ ...profile, potential: 5, module: moduleX }, tables);
    assert.deepEqual([p.maxEnergy, p.talent.chance], [4, 0.27]);
    const source = caster(create(p), 1);
    assert.deepEqual(source.ref.get(source.state).range.tiles, p.range);
    const charge = (state) => source.ref.get(state).action.actions.get("indigo/charge");
    let state = until(source.state, (s) => charge(s).state.energy === 4, 360);
    const victim = enemy(state, [3, 1]);
    state = until(
        victim.state,
        (s) => source.ref.get(s).action.actions.get("normal-attack").execution !== null,
    );
    const active = activate(state, source.ref);
    assert.deepEqual(source.ref.get(active.state).range.tiles, p.skill.range);
    assert.equal(charge(active.state).state.energy, 4);
    assert.equal(actions.hasExecution(active.state, source.ref, null), false);
    assert.ok(Math.abs(actions.resolveBaseInterval(source.ref.get(active.state)) - 18) < 1e-8);
    state = until(active.state, (s) => projectiles.all(s).some(() => true));
    assert.equal(projectiles.all(state).toArray().length, 5);
    assert.equal(charge(state).state.energy, 0);
    let seed = state.execution.rngState;
    let expectedBinds = 0;
    for (let i = 0; i < 5; i++) {
        const draw = next(seed);
        seed = draw.state;
        if (draw.value < p.talent.chance) expectedBinds++;
    }
    state = until(state, (s) => s.events.filter((e) => e.type === "DAMAGE").length === 5);
    assert.equal(state.execution.rngState, seed);
    assert.equal(forHost(state, victim.ref).filter(effect => effect.definition === bind).toArray().length, expectedBinds);
    assert.ok(
        Math.abs(100000 - victim.ref.get(state).vitality.health.hp - p.attributes.attack * 2.5) <
            1e-7,
    );
    // Seed 1's draws include successful and failed rolls across the five projectiles.
    const bound = forHost(state, victim.ref).find((e) => e.definition === bind);
    assert.equal(bound.resistable, false);
    assert.equal(bound.expiration.type, "DEADLINE");
    state = skills.finish(state, active.value);
    assert.deepEqual(source.ref.get(state).range.tiles, p.range);
    assert.throws(
        () => resolve({ ...profile, elite: 0, level: 1, skillIndex: 1, skillLevel: 1 }, tables),
        /locked/,
    );
    assert.throws(
        () => resolve({ ...profile, level: 39, module: moduleX }, tables),
        /higher elite/,
    );
});

test("Labyrinth damages another source's bound targets on their own 0.5s timers, while ordinary shots avoid them", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(p));
    const held = enemy(source.state, [3, 1], 2);
    const free = enemy(held.state, [2, 0]);
    let state = install(free.state, held.ref, bind, {
        source: null,
        scopes: [],
        resistable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    }).state;
    const active = activate(state, source.ref);
    assert.deepEqual(source.ref.get(active.state).range.tiles, p.range);
    state = until(active.state, (s) => projectiles.all(s).some(() => true));
    assert.ok(
        projectiles
            .all(state)
            .toArray()
            .every((b) => b.state.target === free.ref),
    );
    const damage = (s) =>
        s.events.find((e) => e.type === "DAMAGE" && e.targetUnitId === held.ref.id);
    state = until(state, (s) => damage(s) !== undefined);
    assert.ok(Math.abs(damage(state).amount - p.attributes.attack * 0.2) < 1e-8);
    const tick = state.tick;
    state = until(step(state, []), (s) => damage(s) !== undefined);
    assert.equal(state.tick - tick, 15);
    state = skills.finish(state, active.value);
    const hp = held.ref.get(state).vitality.health.hp;
    for (let i = 0; i < 40; i++) state = step(state, []);
    assert.equal(held.ref.get(state).vitality.health.hp, hp);
});

test("Labyrinth checks binding every skill tick but waits one damage period per newly eligible target", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(p));
    const first = enemy(source.state, [3, 1]);
    const second = enemy(first.state, [2, 0]);
    const effect = { source: null, scopes: [], resistable: false, enabled: true, expiration: { type: "INFINITE" } };
    let state = install(second.state, source.ref, disarm, effect).state;
    const held = install(state, first.ref, bind, effect);
    state = activate(held.state, source.ref).state;
    const start = state.tick;
    const interval = p.skill.damageInterval;
    const hp = target => target.get(state).vitality.health.hp;
    const advanceTo = tick => {
        while (state.tick < tick) state = step(state, []);
    };

    advanceTo(start + 5);
    state = install(state, second.ref, bind, effect).state;
    advanceTo(start + interval);
    assert.equal(hp(first.ref), 100000);
    assert.equal(hp(second.ref), 100000);
    state = step(state, []);
    assert.ok(hp(first.ref) < 100000);
    assert.equal(hp(second.ref), 100000);
    advanceTo(start + 5 + interval);
    state = step(state, []);
    assert.equal(hp(second.ref), hp(first.ref));

    advanceTo(start + 2 * interval);
    const before = hp(first.ref);
    state = remove(state, held.value);
    state = step(state, []);
    assert.equal(hp(first.ref), before);
    state = install(state, first.ref, bind, effect).state;
    advanceTo(state.tick + interval);
    assert.equal(hp(first.ref), before);
    state = step(state, []);
    assert.ok(hp(first.ref) < before);
});

test("elite zero Indigo stores three charges and can still shoot a bound enemy before the talent unlocks", () => {
    const recruit = resolve({ ...profile, elite: 0, level: 1, skillLevel: 1, trust: 0 }, tables);
    assert.equal(recruit.maxEnergy, 3);
    assert.equal(recruit.talent, null);
    const source = caster(create(recruit));
    const victim = enemy(source.state, [2, 1]);
    const state = install(victim.state, victim.ref, bind, {
        source: null,
        scopes: [],
        resistable: false,
        enabled: true,
        expiration: { type: "INFINITE" },
    }).state;
    const hit = until(state, (state) => victim.ref.get(state).vitality.health.hp < 100000);
    assert.equal(100000 - victim.ref.get(hit).vitality.health.hp, recruit.attributes.attack);
    assert.equal(hit.execution.rngState, state.execution.rngState);
});

test("Labyrinth reads the actual current attack range independently of ordinary target eligibility", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(p));
    const target = enemy(source.state, [6, 1]);
    let state = install(target.state, target.ref, bind, {
        source: null,
        scopes: [],
        resistable: false,
        expiration: { type: "INFINITE" },
        enabled: true,
    }).state;
    state = activate(state, source.ref).state;
    for (let i = 0; i < 30; i++) state = step(state, []);
    assert.equal(target.ref.get(state).vitality.health.hp, 100000);

    state = update(state, source.ref, setTiles([[5, 0]]));
    state = until(state, (s) => target.ref.get(s).vitality.health.hp < 100000);
    assert.deepEqual(source.ref.get(state).definition.range.tiles, p.range);
    assert.equal(source.ref.get(state).action.actions.get("normal-attack").execution, null);
});


test("Indigo stores energy without accumulating fractional attack interval delay", () => {
    const parameters = resolve(profile, tables);
    const source = caster(create(parameters));
    let state = activate(source.state, source.ref).state;
    const unit = source.ref.get(state);
    const speed = actions.resolveBaseInterval(unit) * 100 / 20.5;
    state = update(state, source.ref, actions.setSpeedContribution({
        id: "fractional-cadence", group: null,
        value: [modifier({ addition: speed - actions.resolveSpeed(unit) })],
    }));

    const energy = (battle) => source.ref.get(battle).action.actions.get("indigo/charge").state.energy;
    const acquiredAt = [];
    for (let expected = 1; expected <= 3; expected++) {
        state = until(state, (battle) => energy(battle) === expected);
        acquiredAt.push(state.tick);
    }
    assert.deepEqual(acquiredAt, [13, 34, 54]);
});

for (const skillIndex of [0, 1]) {
    for (const charging of [false, true]) {
        test(`Indigo S${skillIndex + 1} ${charging ? "charging" : "attack"} caps its 0.4s delay by the attack period`, () => {
            const source = caster(create(resolve({ ...profile, skillIndex }, tables)));
            let state = charging ? source.state : enemy(source.state, [3, 1]).state;
            state = activate(state, source.ref).state;
            state = update(state, source.ref, actions.setSpeedRange({ min: 600, max: 600 }));
            const period = actions.resolveAttackPeriod(source.ref.get(state));
            const start = state.tick;
            assert.ok(period < 12);
            state = until(state, s => s.events.some(e => e.type === "ACTION_RELEASED"));
            assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick, start + Math.round(period));
            if (charging) {
                assert.equal(source.ref.get(state).action.actions.get("indigo/charge").state.energy, 1);
            } else {
                assert.equal(projectiles.all(state).some(() => true), true);
            }
        });

        test(`Indigo S${skillIndex + 1} ${charging ? "charging" : "attack"} keeps its cached execution budget after a release and an attack speed increase`, () => {
            const source = caster(create(resolve({ ...profile, skillIndex }, tables)));
            const actionId = charging ? "indigo/charge" : "normal-attack";
            let state = charging ? source.state : enemy(source.state, [3, 1]).state;
            state = activate(state, source.ref).state;
            state = update(state, source.ref, actions.setSpeedRange({ min: 100, max: 100 }));
            const period = actions.resolveAttackPeriod(source.ref.get(state));
            assert.ok(period > 12);
            state = step(state, []);
            const execution = source.ref.get(state).action.actions.get(actionId).execution;
            state = until(state, s => s.events.some(e => e.type === "ACTION_RELEASED"));
            assert.equal(state.events.find(e => e.type === "ACTION_RELEASED").tick, execution.startedAtTick + 12);
            assert.ok(execution.ref.get(state));
            state = update(state, source.ref, actions.setSpeedRange({ min: 600, max: 600 }));
            const readyAt = source.ref.get(state).action.actions.get(actionId).cooldown.readyAtTick;
            const finishAt = execution.startedAtTick + Math.round(period);
            assert.ok(readyAt < finishAt);
            while (state.tick < finishAt) {
                state = step(state, []);
                assert.ok(execution.ref.get(state));
            }
            state = step(state, []);
            assert.equal(execution.ref.get(state), undefined);
        });
    }
}

test("Indigo's released S2 shot retains its scaled bind chance, applying bind before cached damage after retreat", () => {
    const p = resolve({ ...profile, skillIndex: 1 }, tables);
    const source = caster(create(p), 6);
    const victim = enemy(source.state, [3, 1]);
    let checked = false;
    let state = update(victim.state, victim.ref, setHook(targetFormula, {
        id: "observe-bind", priority: 0,
        invoke(battle, { request }, value) {
            assert.equal(request.source, null);
            assert.equal(request.killer, null);
            const bound = forHost(battle, victim.ref).find(effect => effect.definition === bind);
            assert.ok(bound);
            assert.equal(bound.source, source.ref);
            assert.equal(bound.resistable, false);
            assert.deepEqual(bound.expiration, { type: "DEADLINE", tick: battle.tick + p.talent.durationTicks });
            checked = true;
            return { state: battle, value };
        },
    }));
    state = activate(state, source.ref).state;
    const draw = next(state.execution.rngState);
    assert.ok(draw.value >= p.talent.chance && draw.value < p.talent.chance * p.skill.chanceScale);
    state = until(state, s => projectiles.all(s).some(() => true));
    assert.equal(state.execution.rngState, 6);
    const [bolt] = projectiles.all(state);
    assert.equal(bolt.definition.id, "projectile_chr_indigo_s2");
    state = removeUnit(state, source.ref, { reason: "RETREAT" });
    state = projectiles.remove(state, bolt.ref, "EXPLICIT");
    assert.equal(checked, true);
    assert.equal(state.execution.rngState, draw.state);
    assert.equal(100000 - victim.ref.get(state).vitality.health.hp, p.attributes.attack);
});

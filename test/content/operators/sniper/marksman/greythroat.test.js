import assert from "node:assert/strict";
import { test } from "node:test";
import { loadTables } from "../../../../../dist/data/load.js";
import { create } from "../../../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import { resolve } from "../../../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { stun } from "../../../../../dist/core/effects/abnormal/index.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { resolveAttackPeriod, resolveSpeed, setSpeedRange, clearSpeedRange } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack, setAttackContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { extendTime, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { remove, removing, setHook, update } from "../../../../../dist/core/unit/index.js";
import { battle } from "../../../../helpers/battle.js";
import { spawn } from "../../../../helpers/unit.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";

const tables = await loadTables();
const base = { elite: 2, level: 70, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null };
const moduleY = { id: "uniequip_002_swllow", level: 3 };
function setup(config = {}, rngState = 1) {
    const parameters = resolve({ ...base, ...config }, tables);
    return { ...spawn(battle([], { rngState }), create(parameters), [2, 1], { occupancy: { tile: [2, 1], direction: "RIGHT" }, facing: { direction: "RIGHT" } }), parameters };
}
function enemy(state, position, layer = "GROUND", taunt = 0) {
    return spawn(state, {
        id: "enemy", hooks: Hooks.empty(),
        side: { value: "ENEMY" }, rank: { value: "NORMAL" }, tags: { groups: [], filters: [] },
        targetable: { category: "DEFAULT", hatred: "ROUTE_DISTANCE", taunt: attribute(taunt, -2, 2), restrictions: [] },
        layer: { type: layer }, hitbox: { shape: { type: "CIRCLE", offset: [0,0], radius: 0.1 } },
        vitality: vitality(10000),
    }, position);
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

test("Greythroat growth validates skill and module unlocks and resolves the MAR-Y talent", () => {
    const p = resolve({ ...base, module: moduleY }, tables);
    assert.equal(p.talent.chance, 0.21);
    assert.equal(p.groundSpeed, 8);
    assert.equal(p.skill.sp.capacity, 12);
    assert.throws(() => resolve({ ...base, elite: 0, level: 45, skillIndex: 1, skillLevel: 4 }, tables));
    assert.throws(() => resolve({ ...base, level: 49, module: moduleY }, tables));
});
test("Greythroat prefers air and gains conditional MAR-Y speed", () => {
    const host = setup({ module: moduleY });
    const ground = enemy(host.state, [3,1], "GROUND", 2);
    const flying = enemy(ground.state, [4,1], "AIR");
    const result = hits(flying.state, 1);
    assert.equal(result.events[0].targetUnitId, flying.ref.id);
    assert.equal(resolveSpeed(host.ref.get(result.state)), 114);
});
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
test("Greythroat's ordinary startup uses the unclamped period and resamples the loop at the end of Begin", () => {
    const host = setup();
    const target = enemy(host.state, [4, 1]);
    const slot = host.ref.get(target.state).action.actions.get("normal-attack").ref;
    let state = update(target.state, host.ref, setSpeedRange({ min: 50, max: 50 }));
    state = step(state, []);
    const { startedAtTick, state: { clock: { timing } } } = slot.get(state).execution;
    const period = resolveAttackPeriod(host.ref.get(state));
    assert.equal(timing.budgetTicks, period);
    const begin = timing.beginUntilTick;
    assert.equal(begin - startedAtTick, Math.round(5 * period / 35));
    state = update(state, host.ref, setSpeedRange({ min: 600, max: 600 }));
    const factor = resolveAttackPeriod(host.ref.get(state)) / 35;
    while (state.tick <= begin) state = step(state, []);
    assert.equal(slot.get(state).execution.state.clock.timing.beginUntilTick, null);
    state = update(state, host.ref, clearSpeedRange());
    for (let i = 0; i < 10; i++) {
        const shot = projectiles.all(state).find(p => p.definition.id === "projectile_swllow");
        if (shot !== undefined) {
            assert.equal(shot.state.launchedAtTick, Math.ceil(begin + 2 * factor));
            return;
        }
        state = step(state, []);
    }
    assert.fail("ordinary attack did not release");
});

test("Greythroat S1 samples its independent loop immediately, even on a fresh session", () => {
    const host = setup();
    const target = enemy(host.state, [4, 1]);
    const slot = host.ref.get(target.state).action.actions.get("normal-attack").ref;
    let state = modify(target.state, host.ref, 12, false).state;
    state = update(state, host.ref, setSpeedRange({ min: 50, max: 50 }));
    state = step(state, []);
    const { startedAtTick, state: { clock: { timing } } } = slot.get(state).execution;
    assert.equal(timing.beginUntilTick, null);
    assert.equal(timing.budgetTicks, 30);
    state = update(state, host.ref, setSpeedRange({ min: 600, max: 600 }));

    const launched = new Map();
    const releases = [];
    for (let i = 0; i < 12 && launched.size < 2; i++) {
        state = step(state, []);
        for (const projectile of projectiles.all(state).filter(p => p.definition.id === "projectile_swllow")) {
            launched.set(projectile.id, projectile.state.launchedAtTick);
        }
        releases.push(...state.events.filter(e => e.type === "ACTION_RELEASED"));
    }
    assert.deepEqual([...launched.values()], [startedAtTick + 2, startedAtTick + 8]);
    assert.deepEqual(releases.map(e => e.tick), [startedAtTick + 2]);
    assert.equal(host.ref.get(state).skill.sp.value, 8);
});

test("Greythroat S1 alternates ordinary and multicharge volleys in one continuous attack session", () => {
    const host = setup();
    const target = enemy(host.state, [4,1]);
    const slot = host.ref.get(target.state).action.actions.get("normal-attack").ref;
    let state = step(target.state, []);
    const rounds = [slot.get(state).execution];
    const period = resolveAttackPeriod(host.ref.get(state));
    assert.equal(rounds[0].state.round.data.activation, null);
    // Becoming charged after preparation cannot change the committed normal shot.
    state = modify(state, host.ref, 2 * host.parameters.skill.cost, false).state;
    const events = [];
    for (let i = 0; i < 150 && events.filter(e => e.type === "DAMAGE").length < 6; i++) {
        state = step(state, []);
        events.push(...state.events);
        assert.equal(host.ref.get(state).action.actions.size, 1);
        const current = slot.get(state).execution;
        if (current === null) continue;
        assert.equal(current.state.round.data.activation, host.ref.get(state).skill.activation?.ref ?? null);
        if (current.ref !== rounds.at(-1).ref) rounds.push(current);
    }

    assert.equal(rounds.length, 4);
    for (const [index, round] of rounds.entries()) {
        assert.ok(Math.abs(round.startedAtTick - rounds[0].startedAtTick - index * period) < 1);
    }
    assert.deepEqual(rounds.map(r => r.state.clock.timing.definition.beginTicks), [5, 0, 0, 0]);
    assert.deepEqual(rounds.map(r => r.state.clock.timing.definition.triggers.map(t => t.offsetTicks)), [[2], [2, 8], [2, 8], [2]]);
    assert.deepEqual(rounds.map(r => r.state.round.data.scale), [1, 1.4, 1.4, 1]);
    assert.notEqual(rounds[1].state.round.data.activation, null);
    assert.notEqual(rounds[2].state.round.data.activation, null);
    assert.notEqual(rounds[1].state.round.data.activation, rounds[2].state.round.data.activation);
    assert.equal(rounds[3].state.round.data.activation, null);
    const releases = events.filter(e => e.type === "ACTION_RELEASED");
    const damage = events.filter(e => e.type === "DAMAGE");
    const perRound = list => rounds.map((round, i) =>
        list.filter(event => round.startedAtTick <= event.tick && event.tick < (rounds[i + 1]?.startedAtTick ?? Infinity)).length
    );
    assert.equal(releases.length, 4);
    assert.equal(damage.length, 6);
    assert.deepEqual(perRound(releases), [1, 1, 1, 1]);
    assert.deepEqual(perRound(damage), [1, 2, 2, 1]);
    assert.equal(events.filter(e => e.type === "SKILL_ACTIVATED").length, 2);
    assert.equal(events.filter(e => e.type === "SKILL_ENDED").length, 2);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).skill.sp.value, 1);
});

test("Greythroat's charged S1 waits for a target and does not acquire an attack Begin after idling", () => {
    const host = setup();
    const slot = host.ref.get(host.state).action.actions.get("normal-attack").ref;
    let state = modify(host.state, host.ref, 12, false).state;
    for (let i = 0; i < 10; i++) {
        state = step(state, []);
        assert.equal(host.ref.get(state).skill.activation, null);
        assert.equal(host.ref.get(state).skill.sp.value, 12);
        assert.equal(slot.get(state).execution, null);
    }
    const target = enemy(state, [4,1]);
    state = step(target.state, []);
    assert.equal(slot.get(state).state.inSession, true);
    assert.equal(slot.get(state).execution.state.clock.timing.definition.beginTicks, 0);
    state = remove(state, target.ref, { reason: "DEATH", killer: null });
    for (let i = 0; i < 60 && slot.get(state).execution !== null; i++) state = step(state, []);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).skill.sp.value, 8);
    assert.equal(slot.get(state).execution, null);
    assert.equal(slot.get(state).state.inSession, false);

    const next = enemy(state, [4,1]);
    state = step(next.state, []);
    const started = slot.get(state).execution;
    assert.equal(started.state.clock.timing.definition.beginTicks, 0);
    assert.equal(started.state.round.data.activation, host.ref.get(state).skill.activation.ref);
    assert.deepEqual(started.state.round.targets, [next.ref]);
    assert.equal(host.ref.get(state).skill.sp.value, 4);
});

test("Greythroat S2 commits a three-shot attack without multiple ACTION SP recovery", () => {
    const host = setup({ skillIndex: 1 });
    const target = enemy(host.state, [4,1]);
    let fueled = modify(target.state, host.ref, 30, false).state;
    fueled = update(fueled, host.ref, setSpeedRange({ min: 50, max: 50 }));
    const activated = step(fueled, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    const startedAtTick = host.ref.get(activated).action.actions.get("normal-attack").execution.startedAtTick;
    const { events, state, releases } = hits(activated, 3);
    assert.equal(releases.length, 1);
    assert.equal(releases[0].sourceUnitId, host.ref.id);
    assert.equal(releases[0].tick, startedAtTick + 2);
    assert.deepEqual(events.map(e => e.tick - events[0].tick), [0, 5, 10]);
    assert.equal(host.ref.get(state).skill.sp.value, 0);
});

test("Greythroat's interrupted S1 attack loses the second shot but its first projectile still hits", () => {
    const host = setup({}, 1);
    const target = enemy(host.state, [4,1]);
    let state = modify(target.state, host.ref, 12, false).state;
    for (let i = 0; i < 80 && !projectiles.all(state).some(p => p.definition.id === "projectile_swllow"); i++) {
        state = step(state, []);
    }
    assert.equal(projectiles.all(state).filter(p => p.definition.id === "projectile_swllow").toArray().length, 1);
    assert.notEqual(host.ref.get(state).skill.activation, null);
    state = install(state, host.ref, stun, { source: null, scopes: [], resistable: true, enabled: true, expiration: { type: "DURATION", duration: 60, remaining: 60, rate: [] } }).state;
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(host.ref.get(state).action.actions.get("normal-attack").execution, null);
    assert.equal(host.ref.get(state).action.actions.get("normal-attack").state.inSession, false);
    const damage = [];
    for (let i = 0; i < 30; i++) {
        state = step(state, []);
        damage.push(...state.events.filter(e => e.type === "DAMAGE"));
    }
    assert.equal(damage.length, 1);
    assert.equal(damage[0].targetUnitId, target.ref.id);
});

test("Greythroat S2 mode changes reset the current volley and its session at both boundaries", () => {
    const host = setup({ skillIndex: 1 });
    const target = enemy(host.state, [4,1]);
    const slot = host.ref.get(target.state).action.actions.get("normal-attack").ref;
    let state = step(target.state, []);
    const normal = slot.get(state).execution;
    assert.deepEqual(normal.state.clock.timing.definition.triggers, [{ type: "RELEASE", offsetTicks: 2 }]);
    state = modify(state, host.ref, host.parameters.skill.cost, false).state;
    state = step(state, [{ type: "SKILL", operation: "ACTIVATE", ref: host.ref }]);
    const enhanced = slot.get(state).execution;
    assert.equal(normal.ref.get(state), undefined);
    assert.equal(enhanced.state.clock.timing.definition.beginTicks, 0);
    assert.deepEqual(enhanced.state.clock.timing.definition.triggers, [{ type: "RELEASE", offsetTicks: 2 }, { type: "OUTPUT", offsetTicks: 7 }, { type: "OUTPUT", offsetTicks: 12 }]);
    assert.ok(Math.abs(resolveAttack(state, host.ref.get(state)) - host.parameters.attributes.attack * 1.4) < 1e-6);
    const activation = host.ref.get(state).skill.activation;
    assert.notEqual(activation, null);
    state = extendTime(state, activation.ref, -host.parameters.skill.durationTicks);
    state = step(state, []);
    assert.equal(host.ref.get(state).skill.activation, null);
    assert.equal(enhanced.ref.get(state), undefined);
    const resumed = slot.get(state).execution;
    assert.equal(resumed.state.clock.timing.definition.beginTicks, 5);
    assert.deepEqual(resumed.state.clock.timing.definition.triggers, [{ type: "RELEASE", offsetTicks: 2 }]);
    assert.equal(resolveAttack(state, host.ref.get(state)), host.parameters.attributes.attack);
    assert.equal(state.events.filter(e => e.type === "ACTION_CANCELLED").length, 1);
});

test("Greythroat's normal bolt uses current attack while the source is registered and the launch sample after removal", () => {
    const host = setup();
    const target = enemy(host.state, [4, 1]);
    const requests = [];
    let state = update(target.state, target.ref, setHook(targetApplied, {
        id: "observe-bolt", priority: 0,
        invoke(current, { request }) {
            requests.push(request);
            return { state: current, value: undefined };
        },
    }));
    let shot;
    for (let tick = 0; tick < 100 && shot === undefined; tick++) {
        state = step(state, []);
        shot = projectiles.all(state).find(p => p.definition.id === "projectile_swllow");
    }
    assert.ok(shot);
    const reference = projectiles.ref(shot);
    const { power, scale } = shot.state.snapshot;
    const boosted = update(state, host.ref, setAttackContribution({
        id: "after-launch", group: null, value: [modifier({ addition: 20 })],
    }));
    const active = projectiles.remove(boosted, reference, "EXPLICIT");
    const ending = remove(update(boosted, host.ref, setHook(removing, {
        id: "hit-during-removal", priority: 0,
        invoke(current) {
            assert.equal(host.ref.get(current).lifecycle, "ENDING");
            return { state: projectiles.remove(current, reference, "EXPLICIT"), value: undefined };
        },
    })), host.ref, { reason: "RETREAT" });
    const absent = projectiles.remove(remove(boosted, host.ref, { reason: "RETREAT" }), reference, "EXPLICIT");

    assert.deepEqual(requests.map(request => ({
        source: request.source, killer: request.killer, power: request.parameters.attack.power,
        multiplier: request.parameters.attack.multiplier, applyWay: request.applyWay,
    })), [
        { source: host.ref, killer: host.ref, power: power + 20, multiplier: scale, applyWay: "RANGED" },
        { source: host.ref, killer: host.ref, power: power + 20, multiplier: scale, applyWay: "RANGED" },
        { source: null, killer: null, power, multiplier: scale, applyWay: "RANGED" },
    ]);
    for (const result of [active, ending]) {
        assert.equal(target.ref.get(result).vitality.health.hp, 10000 - (power + 20) * scale);
    }
    assert.equal(target.ref.get(absent).vitality.health.hp, 10000 - power * scale);
});

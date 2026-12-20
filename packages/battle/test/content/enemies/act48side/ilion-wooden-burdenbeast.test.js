// Contract: [Ilion Wooden Burdenbeast](../../../../../../docs/content/enemies/act48side/ilion-wooden-burdenbeast.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { duration, install } from "../../../../dist/core/effect/index.js";
import { stun } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve } from "../../../../dist/core/unit/attribute.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { disappeared, isPresent } from "../../../../dist/core/unit/capability/presence/index.js";
import { reassign, ref as routeRef } from "../../../../dist/core/unit/capability/route/index.js";
import { remove, setHook, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, advanceUntil, target } from "../../../helpers/scenario.js";

const beast = state => spawnEnemy(state, "enemy_10159_mntrjn", "WALK");
const slug = state => spawnEnemy(state, "enemy_1007_slime", "WALK", { destination: null });

function speed(state, ref) {
    const unit = ref.get(state);
    return resolve(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
}

test("the beast crosses a free blocking slot without combat", () => {
    const ally = target(battle(), [2, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 5, rule: blocker.ground, restrictions: [] },
    });
    const bus = beast(ally.state);
    const passed = advanceUntil(bus.state, s => bus.ref.get(s).position[0] > 3, 90);
    assert.equal(ally.ref.get(passed).vitality.health.hp, 10000);
});

test("search skips machines, airborne walkers, bosses and distant targets, but takes a nearby elite", () => {
    const bus = beast(battle());
    const machine = spawnEnemy(bus.state, "enemy_1302_ymtro_2", "WALK");
    const air = spawnEnemy(machine.state, "enemy_10045_parrot", "WALK");
    const boss = spawnEnemy(air.state, "enemy_1007_slime", "WALK", {
        overwrittenData: { levelType: { m_defined: true, m_value: "BOSS" } },
    });
    const far = slug(boss.state);
    const elite = spawnEnemy(update(far.state, far.ref, setPosition([2, 1])), "enemy_1045_hammer", "WALK");
    const loaded = advanceTo(elite.state, 1);
    for (const { ref } of [machine, air, boss, far]) assert.ok(isPresent(ref.get(loaded)));
    assert.equal(isPresent(elite.ref.get(loaded)), false);
    assert.ok(speed(loaded, bus.ref) < speed(bus.state, bus.ref));
});

test("stun pauses search, and boarding breaks an existing block", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    });
    const bus = beast(guard.state);
    const rider = slug(install(bus.state, bus.ref, stun, { ...effectInitial, expiration: duration(2) }).state);
    const waiting = advanceTo(rider.state, 2);
    assert.equal(rider.ref.get(waiting).blockable.relation.blocker, guard.ref);
    const boarded = advanceTo(waiting, 3);
    assert.equal(isPresent(rider.ref.get(boarded)), false);
    assert.equal(rider.ref.get(boarded).blockable.relation, null);
});

test("five seats apply independent additive penalties and a departing rider frees one seat", () => {
    const bus = beast(battle());
    const riders = [];
    let state = bus.state;
    for (let i = 0; i < 6; i++) {
        const rider = slug(state);
        state = rider.state;
        riders.push(rider.ref);
    }
    state = advanceTo(state, 1);
    const waiting = riders.filter(ref => isPresent(ref.get(state)));
    assert.equal(waiting.length, 1);
    const aboard = riders.filter(ref => !isPresent(ref.get(state)));
    const four = remove(state, aboard[0], { reason: "SCRIPT" });
    assert.ok(Math.abs(speed(four, bus.ref) / speed(bus.state, bus.ref) - 0.2) < 1e-9);
    const full = advanceTo(four, 2);
    assert.equal(isPresent(waiting[0].get(full)), false);
    const unloaded = remove(full, bus.ref, { reason: "DEATH", killer: null });
    assert.equal(aboard[0].get(unloaded), undefined);
    for (const ref of [...aboard.slice(1), waiting[0]]) assert.ok(isPresent(ref.get(unloaded)));
});

test("release reassigns the current route index before appearing near the beast", () => {
    const bus = beast(battle());
    const rider = slug(bus.state);
    const plan = {
        startPosition: [1, 1],
        checkpoints: [
            { type: "MOVE", position: [3, 1], offset: [0, 0], randomizeOffset: false },
            { type: "MOVE", position: [1, 1], offset: [0, 0], randomizeOffset: false },
            { type: "MOVE", position: [5, 1], offset: [0, 0], randomizeOffset: false },
        ],
        destination: null,
    };
    const moving = update(rider.state, bus.ref, reassign(routeRef(bus.ref.get(rider.state).route.main), plan));
    const loaded = advanceUntil(moving, s => bus.ref.get(s).route.main.index === 1, 110);
    const position = bus.ref.get(loaded).position;
    const released = remove(loaded, bus.ref, { reason: "DEATH", killer: null });
    const passenger = rider.ref.get(released);
    assert.ok(isPresent(passenger));
    // The rider is still at [1, 1] when reassignment enters the return checkpoint.
    assert.equal(passenger.route.main.index, 2);
    assert.ok(passenger.position.every((x, i) => Math.abs(x - position[i]) <= 0.2));
    assert.ok(rider.ref.get(advanceTo(released, released.tick + 30)).position[0] > passenger.position[0]);
});

test("carrier removal inside a disappearance callback unloads the rider once and stops search", () => {
    const bus = beast(battle());
    const first = slug(bus.state);
    const next = slug(first.state);
    const armed = update(next.state, first.ref, setHook(disappeared, {
        id: "test/remove-carrier", priority: 0,
        invoke: state => ({ state: remove(state, bus.ref, { reason: "SCRIPT" }), value: undefined }),
    }));
    const final = advanceTo(armed, 1);
    assert.equal(bus.ref.get(final), undefined);
    assert.ok(isPresent(first.ref.get(final)));
    assert.ok(isPresent(next.ref.get(final)));
    assert.equal(next.ref.get(final).route.main.plan.destination, null);
});

test("a rider removed while disappearing leaves neither a speed penalty nor a pending release", () => {
    const bus = beast(battle());
    const rider = slug(bus.state);
    const armed = update(rider.state, rider.ref, setHook(disappeared, {
        id: "test/remove-rider", priority: 0,
        invoke: (state, ref) => ({ state: remove(state, ref, { reason: "SCRIPT" }), value: undefined }),
    }));
    const loaded = advanceTo(armed, 1);
    assert.equal(speed(loaded, bus.ref), speed(bus.state, bus.ref));
    const released = remove(loaded, bus.ref, { reason: "SCRIPT" });
    assert.equal(rider.ref.get(released), undefined);
});

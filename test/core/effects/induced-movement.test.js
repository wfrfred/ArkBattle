// Contract: [navigation](../../../docs/architecture/navigation.md#控制选择与计时).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../../helpers/battle.js";
import { attribute } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import { createChange } from "../../../dist/core/unit/change.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as route from "../../../dist/core/unit/capability/route/index.js";
import * as blocking from "../../../dist/core/battle/blocking/index.js";
import { blockable, blocker } from "../../../dist/core/unit/capability/blocking/index.js";
import { step } from "../../../dist/core/battle/index.js";
import { updateTile } from "../../../dist/core/battle/battlefield.js";
import { create as createMap, get as getTile } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { hole } from "../../../dist/content/terrain/definition.js";
import { createRng } from "../../../dist/core/common/rng.js";
import { createFear, createAttract } from "../../../dist/core/effects/induced-movement.js";
import { resistance } from "../../../dist/core/effects/resistance.js";

const inducedInitial = { ...effectInitial, resistable: true };

const mainPlan = {
    startPosition: [1, 0], destination: { type: "MOVE", position: [7, 0] },
    checkpoints: [{ type: "WAIT", anchor: "ENTER", tick: 9, timer: null }],
};
function unit(position, definition, initial = {}) {
    return { definition: { hooks: Hooks.empty(), ...definition }, initial, hooks: Hooks.empty(), position };
}
function traveller(position = [1, 0], plan = mainPlan) {
    return unit(position, {
        id: "traveller",
        route: { alwaysCheckCurrentPoint: true },
        blockable: { volume: 1, restrictions: [] },
        layer: { type: "GROUND" },
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
        },
    }, { locomotion: { mode: "WALK" }, route: { plan, offset: [0, 0] } });
}
function owner(position) {
    return unit(position, {
        id: "owner",
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: { ...blocker.ground, radius: 3 }, restrictions: [] },
    });
}
function target(state, host) {
    return route.movementTarget(state, host)?.goal;
}
function ticks(state, count) {
    for (let i = 0; i < count; i++) state = step(state, []);
    return state;
}
function setCost(state, position, walkCost) {
    return updateTile(state, position, { ...getTile(state.battlefield.map, position).state, walkCost });
}

test("fear releases blocks and overrides attraction, then restores the same ordinary route and wait", () => {
    let state = battle([traveller(), owner([0, 0])], { rows: 1 });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const main = route.ref(host.get(state).route.main);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, host), source);

    const attracted = effects.install(state, host, createAttract([0, 0]), inducedInitial);
    state = attracted.state;
    assert.equal(blocking.blockerOf(state, host), undefined);
    assert.equal(host.get(state).blockable.offset, null);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, host), undefined);
    assert.deepEqual(target(state, host), [0, 0]);

    // Only one allowed fear destination, one cell away from the source.
    const feared = effects.install(state, host, createFear((_battle, p) => p[0] !== 2), {
        ...inducedInitial, source,
    });
    state = feared.state;
    const goal = target(state, host);
    assert.ok(goal[0] > 1.75 && goal[0] < 2.25);
    assert.ok(Math.abs(goal[1]) <= 0.25);
    assert.equal(route.activeContext(host.get(state)).alwaysCheckCurrentPoint, false);
    state = ticks(state, 3);
    assert.equal(main.get(state).current.timer, 6);
    assert.equal(main.get(state).index, 0);

    state = effects.remove(state, feared.value);
    assert.deepEqual(target(state, host), [0, 0]);
    assert.equal(blocking.blockerOf(blocking.search(state, source), host), undefined);
    state = effects.remove(state, attracted.value);
    assert.equal(route.activeContext(host.get(state)).ref, main);
    assert.equal(main.get(state).current.timer, 6);
    assert.equal(host.get(state).route.overrides.length, 0);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, host), source);
});

test("fear samples offset before candidates, prunes over-distance cells, and retains candidates without source", () => {
    let state = battle([traveller(), owner([0, 0])], { rows: 1, columns: 9, rngState: 17 });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const feared = effects.install(state, host, createFear((_battle, p) => p[0] !== 7), {
        ...inducedInitial, source,
    });
    state = feared.state;
    const rng = createRng(17);
    const offset = [(rng.next() - 0.5) * 0.5, (rng.next() - 0.5) * 0.5];
    rng.int(1);
    assert.equal(state.execution.rngState, rng.state());
    assert.deepEqual(target(state, host), [1 + offset[0], offset[1]]);
    assert.deepEqual(feared.value.get(state).state.candidates, []);
    state = units.remove(state, source, { reason: "EXPLICIT" });
    const before = state.execution.rngState;
    state = ticks(state, 4);
    assert.notEqual(state.execution.rngState, before);
    assert.equal(feared.value.get(state).lifecycle, "ACTIVE");
    assert.ok(Math.abs(host.get(state).position[0] - 1) <= 0.25);
});

test("fear with no source falls back to its own cell, then reselects on each completed checkpoint", () => {
    let state = battle([traveller()], { rows: 1 });
    const host = units.ref(get(state, 0));
    const feared = effects.install(state, host, createFear(() => false), inducedInitial);
    state = feared.state;
    assert.deepEqual(feared.value.get(state).state.candidates, []);
    const first = target(state, host);
    const seed = state.execution.rngState;
    state = ticks(state, 4);
    assert.notEqual(state.execution.rngState, seed);
    assert.ok(Math.abs(first[0] - 1) <= 0.25);
    assert.ok(Math.abs(host.get(state).position[0] - 1) <= 0.25);
});

test("attract ignores expensive origin but rejects expensive intervening paths and retries when unblocked", () => {
    let state = battle([traveller()], { rows: 1 });
    const host = units.ref(get(state, 0));
    state = setCost(state, [1, 0], 1000);
    state = setCost(state, [2, 0], 1000);
    const attracted = effects.install(state, host, createAttract([3, 0]), inducedInitial);
    state = ticks(attracted.state, 2);
    assert.deepEqual(host.get(state).position, [1, 0]);
    state = setCost(state, [2, 0], 1);
    state = ticks(state, 3);
    assert.deepEqual(host.get(state).position, [3, 0]);
    const newer = effects.install(state, host, createAttract([4, 0]), inducedInitial);
    state = ticks(newer.state, 2);
    assert.deepEqual(host.get(state).position, [4, 0]);
    state = ticks(effects.remove(state, newer.value), 2);
    assert.deepEqual(host.get(state).position, [3, 0]);
    state = ticks(state, 2);
    assert.deepEqual(host.get(state).position, [3, 0]);
});

test("fear shares one controller and transfers it when the selected source ends", () => {
    let state = battle([traveller(), owner([0, 0])], { rows: 1 });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    // This high cost is between the candidate and the main destination, not on the fear route.
    // The acquisition candidate check is topological; the generated fear route uses the weighted cap.
    state = setCost(state, [3, 0], 1000);
    const first = effects.install(state, host, createFear((_battle, p) => p[0] !== 2), { ...inducedInitial, source });
    state = first.state;
    const context = first.value.get(state).state.context;
    assert.deepEqual(first.value.get(state).state.candidates, [[2, 0]]);
    const second = effects.install(state, host, createFear((_battle, p) => p[0] !== 4), { ...inducedInitial, source });
    state = second.state;
    assert.equal(host.get(state).route.overrides.length, 1);
    assert.equal(second.value.get(state).state.context, null);
    assert.equal(first.value.get(state).state.context, context);
    // Removing the selected first source replaces the route using the other source's retained set.
    state = effects.remove(state, first.value);
    assert.equal(host.get(state).route.overrides.length, 1);
    assert.equal(second.value.get(state).state.context, context);
    // Now [4,0] is rejected by the weighted fear distance; it is pruned from that source.
    assert.deepEqual(second.value.get(state).state.candidates, []);
    state = effects.remove(state, second.value);
    assert.equal(host.get(state).route.overrides.length, 0);
});

test("attract maintains one controller while changing the selected source", () => {
    let state = battle([traveller()]);
    const host = units.ref(get(state, 0));
    const first = effects.install(state, host, createAttract([0, 0]), inducedInitial);
    const context = first.value.get(first.state).state.context;
    const second = effects.install(first.state, host, createAttract([4, 0]), inducedInitial);
    state = second.state;
    assert.equal(host.get(state).route.overrides.length, 1);
    assert.equal(first.value.get(state).state.context, null);
    assert.equal(second.value.get(state).state.context, context);
    assert.deepEqual(target(state, host), [4, 0]);
    state = effects.remove(state, second.value);
    assert.equal(first.value.get(state).state.context, context);
    assert.deepEqual(target(state, host), [0, 0]);
    state = effects.remove(state, first.value);
    assert.equal(host.get(state).route.overrides.length, 0);
});

test("a release hook that ends the incoming fear cannot leave a controller or blocking restriction", () => {
    const actor = traveller();
    const fear = createFear(() => false);
    const hooks = Hooks.empty().set(blockable.released, {
        id: "end-fear", priority: 0,
        invoke: (battle, { host }) => {
            const self = effects.forHost(battle, host).find(effect => effect.definition === fear);
            return { state: self === undefined ? battle : effects.remove(battle, effects.ref(self)), value: undefined };
        },
    });
    let state = battle([{ ...actor, definition: { ...actor.definition, hooks } }, owner([0, 0])]);
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, host), source);
    state = effects.install(state, host, fear, { ...inducedInitial, source }).state;
    assert.equal(effects.forHost(state, host).some(effect => effect.definition === fear), false);
    assert.equal(host.get(state).route.overrides.length, 0);
    assert.equal(host.get(state).blockable.restrictions.length, 0);
    state = blocking.search(state, source);
    assert.equal(blocking.blockerOf(state, host), source);
});

test("fear snapshots candidates at install, preserving them and discarded targets across reactivation", () => {
    let state = battle([traveller(), owner([0, 0])], { rows: 1 });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const initial = effects.install(state, host, createFear((_battle, p) => p[0] !== 2), {
        ...inducedInitial, source, enabled: false,
    });
    state = initial.state;
    assert.deepEqual(initial.value.get(state).state.candidates, [[2, 0]]);
    assert.equal(host.get(state).route.overrides.length, 0);

    // Source is now ahead of the host: a fresh sector would no longer contain tile [2,0].
    state = units.update(state, source, createChange(self => ({ ...self, position: [5, 0] })));
    state = effects.setEnabled(state, initial.value, true);
    assert.deepEqual(initial.value.get(state).state.candidates, [[2, 0]]);
    assert.ok(target(state, host)[0] > 1.75);

    state = effects.setEnabled(state, initial.value, false);
    state = setCost(state, [1, 0], 1000);
    state = effects.setEnabled(state, initial.value, true);
    assert.deepEqual(initial.value.get(state).state.candidates, []);
    state = effects.setEnabled(state, initial.value, false);
    state = setCost(state, [1, 0], 1);
    state = units.update(state, source, createChange(self => ({ ...self, position: [0, 0] })));
    state = effects.setEnabled(state, initial.value, true);
    assert.deepEqual(initial.value.get(state).state.candidates, []);
    assert.ok(Math.abs(target(state, host)[0] - 1) <= 0.25);
});

test("induced movement also releases outgoing blocks for a moving blocker", () => {
    const actor = traveller();
    const blockingDefinition = owner([1, 0]).definition.blocker;
    const { blockable: _, ...definition } = actor.definition;
    let state = battle([
        { ...actor, definition: { ...definition, blocker: blockingDefinition } },
        traveller([2, 0]),
    ]);
    const host = units.ref(get(state, 0));
    const target = units.ref(get(state, 1));
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, target), host);
    const installed = effects.install(state, host, createAttract([0, 0]), inducedInitial);
    state = installed.state;
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, target), undefined);
    state = effects.remove(state, installed.value);
    state = blocking.search(state, host);
    assert.equal(blocking.blockerOf(state, target), host);
});


test("fear snapshots the radius-ten, inclusive 45-degree sector excluding END and hole tiles", () => {
    const rows = 21;
    const columns = 14;
    const end = [3, 10];
    const excluded = [4, 10];
    const base = battle([], { rows, columns }).battlefield.map;
    const tiles = base.tiles.values().toArray().reduce((result, tile, index) => {
        const changed = index === excluded[1] * columns + excluded[0]
            ? createTile({ ...tile.definition, terrain: hole.create({}) })
            : tile;
        return result.add(changed);
    }, Tiles.empty());
    const map = createMap(rows, columns, tiles, [{ type: "END", position: end }], []);
    const plan = { ...mainPlan, startPosition: [2, 10], destination: { type: "MOVE", position: [13, 10] } };
    let state = battle([traveller([2, 10], plan), owner([1, 10])], { map });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const installed = effects.install(state, host, createFear((battle, position) =>
        getTile(battle.battlefield.map, position, hole) !== undefined
    ), { ...inducedInitial, source, enabled: false });
    state = installed.state;
    const candidates = installed.value.get(state).state.candidates;
    const expected = [];
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
            const dx = x - 2;
            const dy = y - 10;
            if (
                dx > 0 && Math.abs(dy) <= dx && dx * dx + dy * dy <= 100 &&
                !(y === 10 && (x === 3 || x === 4))
            ) expected.push([x, y]);
        }
    }
    assert.deepEqual(candidates, expected);
    assert.ok(candidates.some(([x, y]) => x === 3 && y === 9));
    assert.ok(candidates.some(([x, y]) => x === 3 && y === 11));
    assert.ok(candidates.some(([x, y]) => x === 12 && y === 10));

    state = units.remove(state, source, { reason: "EXPLICIT" });
    assert.deepEqual(installed.value.get(state).state.candidates, expected);
    state = effects.setEnabled(state, installed.value, true);
    const selected = installed.value.get(state).state.context.get(state).current.position;
    assert.ok(expected.some(([x, y]) => selected[0] === x && selected[1] === y));
    assert.ok(installed.value.get(state).state.candidates.length > 0);
});

test("expired simultaneous fears do not generate another route when the first ends", () => {
    let state = battle([traveller(), owner([0, 0])], { rows: 1 });
    const host = units.ref(get(state, 0));
    const source = units.ref(get(state, 1));
    const fear = createFear(() => false);
    const initial = { ...effectInitial, source, expiration: { type: "DEADLINE", tick: 3 } };
    const first = effects.install(state, host, fear, initial);
    const second = effects.install(first.state, host, fear, initial);
    state = second.state;
    const seed = state.execution.rngState;
    state = effects.advance({ ...state, tick: 3 });
    assert.equal(first.value.get(state), undefined);
    assert.equal(second.value.get(state), undefined);
    assert.equal(state.execution.rngState, seed);
    assert.equal(host.get(state).route.overrides.length, 0);
});

test("resistance shortens fear and attraction duration without an extra route update", () => {
    for (const family of ["fear", "attract"]) {
        let state = battle([traveller(), owner([0, 0])], { rows: 1 });
        const host = units.ref(get(state, 0));
        const source = units.ref(get(state, 1));
        const definition = family === "fear" ? createFear(() => false) : createAttract([0, 0]);
        const effect = effects.install(state, host, definition, {
            ...inducedInitial, source,
            expiration: { type: "DURATION", duration: 4, remaining: 4, rate: [] },
        });
        state = effects.advance({ ...effect.state, tick: 1 });
        assert.equal(effect.value.get(state).expiration.remaining, 3);
        const provider = effects.install(state, host, resistance(0.5), effectInitial);
        state = effects.advance({ ...provider.state, tick: 2 });
        assert.equal(effect.value.get(state).expiration.remaining, 1);
        assert.equal(host.get(state).route.overrides.length, 1);
        state = effects.advance({ ...state, tick: 3 });
        assert.equal(effect.value.get(state), undefined);
        assert.equal(host.get(state).route.overrides.length, 0);
        assert.notEqual(provider.value.get(state), undefined);
    }
});

test("forced fear/attract refresh off-map preserves the previously generated context route", () => {
    for (const family of ["fear", "attract"]) {
        let state = battle([traveller(), owner([0, 0])], { rows: 1 });
        const host = units.ref(get(state, 0));
        const source = units.ref(get(state, 1));
        const first = effects.install(state, host,
            family === "fear" ? createFear((_battle, p) => p[0] !== 2) : createAttract([2, 0]),
            { ...inducedInitial, source },
        );
        state = first.state;
        const context = first.value.get(state).state.context;
        const previous = context.get(state);
        const rngState = state.execution.rngState;
        state = units.update(state, host, createChange(self => ({ ...self, position: [-2, 0] })));
        const second = effects.install(state, host,
            family === "fear" ? createFear(() => false) : createAttract([3, 0]),
            { ...inducedInitial, source },
        );
        state = second.state;
        assert.equal(context.get(state), previous);
        assert.equal(state.execution.rngState, rngState);
    }
});

test("an initially off-map controller waits for host return before generating its first route", () => {
    let state = battle([traveller([-2, 0])], { rows: 1 });
    const host = units.ref(get(state, 0));
    const installed = effects.install(state, host, createAttract([3, 0]), inducedInitial);
    state = installed.state;
    const context = installed.value.get(state).state.context;
    assert.deepEqual(context.get(state).plan.checkpoints, []);
    state = ticks(state, 2);
    assert.deepEqual(host.get(state).position, [-2, 0]);
    assert.deepEqual(context.get(state).plan.checkpoints, []);
    state = units.update(state, host, createChange(self => ({ ...self, position: [1, 0] })));
    state = ticks(state, 3);
    assert.deepEqual(host.get(state).position, [3, 0]);
});

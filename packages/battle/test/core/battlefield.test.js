// Contract: [battlefield](../../../../docs/architecture/battlefield.md).
import { Hooks } from "../../dist/core/hook.js";
import * as unitLifecycle from "../../dist/core/unit/hook.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../helpers/battle.js";
import { ref } from "../../dist/core/unit/query.js";
import { update as updateUnits } from "../../dist/core/battlefield/unit.js";
import { at } from "../../dist/core/battlefield/occupancy.js";
import { get as getTile } from "../../dist/core/battlefield/map/map.js";
import { update as updateTile } from "../../dist/core/battlefield/tile.js";
import { updateTile as updateBattleTile, createOverlay, updateOverlay, removeOverlay } from "../../dist/core/battle/battlefield.js";
import { nextTile, path } from "../../dist/core/battlefield/navigation/query.js";
import { within, overlap, sweep } from "../../dist/core/battlefield/spatial/query.js";
import { disappear } from "../../dist/core/unit/capability/presence/operations.js";
import { remove, update } from "../../dist/core/unit/operations.js";

test("a field batch publishes final occupancy without moving bodies or executing lifecycle programs", () => {
    const notices = [];
    const definition = (id) => ({
        id,
        occupancy: { slot: "OCCUPANT" },
        hooks: Hooks.empty().set(unitLifecycle.entered, {
                priority: 0,
                id: "entry",

                invoke: (state) => {
                    notices.push(id);
                    return { state, value: undefined };
                },
            }),
    });
    const state = battle([
        {
            hooks: Hooks.empty(),
            definition: definition("first"),
            position: [0, 0],
            initial: { occupancy: { direction: null, tile: [0, 0] } },
        },
        {
            hooks: Hooks.empty(),
            definition: definition("second"),
            position: [1, 0],
            initial: { occupancy: { direction: null, tile: [1, 0] } },
        },
    ]);
    const first = get(state, 0),
        second = get(state, 1);
    const next = updateUnits(state.battlefield, [
        { ...first, occupancy: { direction: null, ...first.occupancy, tile: [1, 0] } },
        { ...second, occupancy: { direction: null, ...second.occupancy, tile: [0, 0] } },
    ]);

    assert.equal(at(next, [0, 0]).occupant.id, 1);
    assert.equal(at(next, [1, 0]).occupant.id, 0);
    assert.deepEqual(next.units.get(ref(first)).position, [0, 0]);
    assert.equal(at(state.battlefield, [0, 0]).occupant.id, 0);
    assert.equal(at(state.battlefield, [1, 0]).occupant.id, 1);
    assert.deepEqual(notices, ["first", "second"]);
});

test("fractional tile addresses cannot alias an integer tile", () => {
    const dimensions = { rows: 2, columns: 2 };
    const tile = [0, 0.5];
    const state = battle([], dimensions);
    assert.equal(getTile(state.battlefield.map, tile), undefined);

    assert.throws(() => battle([{
        hooks: Hooks.empty(),
        definition: { id: "occupant", hooks: Hooks.empty(), occupancy: { slot: "OCCUPANT" } },
        position: [0, 0],
        initial: { occupancy: { direction: null, tile } },
    }], dimensions), RangeError);

    const covered = createOverlay(state, "WALK", {
        cost: 1,
        cells: [tile],
        denyPassage: true,
        denyDepartures: [],
    });
    assert.deepEqual(nextTile(covered.state.battlefield.navigation, "WALK", [0, 0], [1, 0]), [1, 0]);
});

test("navigation follows current tile costs, directional restrictions and independent overlays", () => {
    const original = battle([], { rows: 1, columns: 3 });
    const destination = [2, 0];

    const blocked = { cost: 1, cells: [[1, 0]], denyPassage: true, denyDepartures: [] };
    const first = createOverlay(original, "WALK", blocked);
    const second = createOverlay(first.state, "WALK", { ...blocked, cost: 7 });
    assert.deepEqual(nextTile(second.state.battlefield.navigation, "FLY", [0, 0], destination), [2, 0]);
    const flight = createOverlay(second.state, "FLY", blocked);

    const covered = removeOverlay(flight.state, first.value);
    assert.equal(nextTile(covered.battlefield.navigation, "WALK", [0, 0], destination), null);
    const direction = updateOverlay(covered, second.value, {
        cost: 1,
        cells: [[0, 0]],
        denyPassage: false,
        denyDepartures: ["RIGHT"],
    });
    const tile = getTile(direction.battlefield.map, [1, 0]);
    const changed = updateBattleTile(direction, [1, 0], { ...tile.state, walkCost: 5 });
    const navigation = changed.battlefield.navigation;
    assert.equal(nextTile(navigation, "WALK", [0, 0], destination), null);
    assert.deepEqual(nextTile(navigation, "WALK", [2, 0], [0, 0]), [0, 0]);
    assert.equal(nextTile(navigation, "FLY", [0, 0], destination), null);

    const walkOpened = removeOverlay(changed, second.value);
    assert.deepEqual(nextTile(walkOpened.battlefield.navigation, "WALK", [0, 0], destination), [2, 0]);
    assert.equal(nextTile(walkOpened.battlefield.navigation, "FLY", [0, 0], destination), null);
    const open = removeOverlay(walkOpened, flight.value);
    const replacement = createOverlay(open, "WALK", blocked);
    const staleRemoval = removeOverlay(replacement.state, first.value);
    assert.equal(nextTile(staleRemoval.battlefield.navigation, "WALK", [0, 0], destination), null);
    assert.throws(() => updateOverlay(staleRemoval, first.value, blocked), RangeError);
    assert.deepEqual(nextTile(original.battlefield.navigation, "WALK", [0, 0], destination), [2, 0]);

    const closed = updateTile(open.battlefield, [1, 0], { ...tile.state, passability: "FLY_ONLY" });
    assert.equal(nextTile(closed.navigation, "WALK", [0, 0], destination), null);
    assert.deepEqual(nextTile(closed.navigation, "FLY", [0, 0], destination), [2, 0]);

    let fork = battle([], { rows: 3, columns: 3 }).battlefield;
    const forkDestination = [2, 1];
    fork = updateTile(fork, [1, 1], {
        ...getTile(fork.map, [1, 1]).state,
        passability: "FLY_ONLY",
    });
    fork = updateTile(fork, [1, 2], { ...getTile(fork.map, [1, 2]).state, walkCost: 5 });
    assert.ok(nextTile(fork.navigation, "WALK", [0, 1], forkDestination)[1] < 1);
    assert.deepEqual([...path(fork.navigation, "WALK", [0, 1], forkDestination)], [[0, 1], [0, 0], [2, 0], [2, 1]]);
    for (const position of [
        [0, 0],
        [1, 0],
        [2, 0],
    ]) {
        fork = updateTile(fork, position, { ...getTile(fork.map, position).state, walkCost: 5 });
    }
    assert.ok(nextTile(fork.navigation, "WALK", [0, 1], forkDestination)[1] > 1);
    assert.deepEqual(nextTile(fork.navigation, "FLY", [0, 1], forkDestination), [2, 1]);
});

test("spatial queries distinguish body position from hitboxes and return current geometric contacts", () => {
    const circle = (radius) => ({ type: "CIRCLE", offset: [0, 0], radius });
    const duringRemoval = [];
    const state = battle([
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "offset",
                hooks: Hooks.empty().set(unitLifecycle.removing, {
                    priority: 0,
                    id: "check-contact",
                    invoke(current, { unit }) {
                        duringRemoval.push({
                            lifecycle: unit.ref.get(current).lifecycle,
                            contacts: sweep(current.battlefield, circle(0.25), [-1, 0], [3, 0]),
                        });
                        return { state: current, value: undefined };
                    },
                }),
                hitbox: { shape: { ...circle(0.5), offset: [2, 0] } },
            },
            position: [0, 0],
        },
        { hooks: Hooks.empty(), initial: {}, definition: { id: "body", hooks: Hooks.empty() }, position: [2, 0] },
        {
            hooks: Hooks.empty(),
            initial: {},
            definition: {
                id: "near",
                hooks: Hooks.empty(),
                presence: {},
                hitbox: { shape: circle(0.25) },
            },
            position: [0, 0],
        },
    ]);
    const ids = (references) => references.map((reference) => reference.id);
    assert.deepEqual(ids(within(state.battlefield, [circle(0.25)], [2, 0])), [1]);
    assert.deepEqual(ids(overlap(state.battlefield, [circle(0.25)], [2, 0])), [0]);
    const contacts = sweep(state.battlefield, circle(0.25), [-1, 0], [3, 0]);
    assert.deepEqual(
        contacts.map(({ target, fraction }) => [target.id, fraction]),
        [[2, 0.125], [0, 0.5625]],
    );

    const hidden = update(state, ref(get(state, 2)), disappear());
    remove(hidden, ref(get(hidden, 0)), { reason: "SCRIPT" });
    assert.deepEqual(duringRemoval, [{ lifecycle: "ENDING", contacts: [] }]);
});

// Contract: [capability](../../docs/architecture/capability.md#range).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../helpers/battle.js";
import { Hooks } from "../../dist/core/hook.js";
import * as units from "../../dist/core/unit/index.js";
import * as range from "../../dist/core/unit/capability/range/index.js";
import { setDirection } from "../../dist/core/unit/capability/occupancy/index.js";
import { create as modifier } from "../../dist/core/common/modifier.js";

test("Range publishes current base tiles and preserves configured and historical range", () => {
    const base = [[0, 0], [1, 0], [-2, 1]];
    const definition = {
        id: "ranged", hooks: Hooks.empty(), range: { tiles: base }, occupancy: { slot: "OCCUPANT" },
    };
    const bare = { id: "bare", hooks: Hooks.empty() };
    const initial = battle([
        { definition, hooks: Hooks.empty(), position: [1, 1], initial: { occupancy: { tile: [1, 1], direction: "RIGHT" } } },
        { definition, hooks: Hooks.empty(), position: [2, 1], initial: { occupancy: { tile: [2, 1], direction: "LEFT" } } },
        { definition: bare, hooks: Hooks.empty(), position: [3, 1], initial: {} },
    ]);
    const first = get(initial, 0);
    const second = get(initial, 1);
    assert.equal(range.hasRangeDefinition(definition), true);
    assert.equal(range.hasRange(get(initial, 2)), false);
    const source = units.ref(first);
    const tiles = [[3, 0], [0, -1]];
    const changed = units.update(initial, source, range.setTiles(tiles));
    const current = source.get(changed);
    assert.equal(current.range.tiles, tiles);
    assert.equal(current.definition, definition);
    assert.equal(current.definition.range.tiles, base);
    assert.equal(source.get(initial), first);
    assert.equal(first.range.tiles, base);
    assert.equal(get(changed, 1), second);
    assert.equal(second.range.tiles, base);
    const turned = units.update(changed, source, setDirection("UP"));
    assert.deepEqual(source.get(turned).range.tiles, tiles);

    const empty = units.update(changed, source, range.setTiles([]));
    assert.equal(range.hasRange(source.get(empty)), true);
    assert.deepEqual(source.get(empty).range.tiles, []);
    const restored = units.update(empty, source, range.setTiles(source.get(empty).definition.range.tiles));
    assert.equal(source.get(restored).range.tiles, base);
    assert.equal(source.get(changed).range.tiles, tiles);
    assert.deepEqual(source.get(empty).range.tiles, []);
});

test("Range extension is an independent attribute resolved against current base and direction", () => {
    const base = [[1, 1], [0, 0], [1, 0]];
    const definition = {
        id: "ranged", hooks: Hooks.empty(), range: { tiles: base }, occupancy: { slot: "OCCUPANT" },
    };
    const initial = battle([
        { definition, hooks: Hooks.empty(), position: [1, 1], initial: { occupancy: { tile: [1, 1], direction: "UP" } } },
    ]);
    const source = units.ref(get(initial, 0));
    const entry = (addition) => ({ id: "extend", group: null, value: [modifier({ addition })] });
    const set = (state, change) => units.update(state, source, change);
    const before = source.get(initial);
    assert.equal(range.resolveForwardExtend(before), 0);
    assert.equal(range.resolveRangeTiles(before), base);

    const grown = set(initial, range.setForwardExtendContribution(entry(1.5)));
    assert.equal(range.resolveForwardExtend(source.get(grown)), 1.5);
    assert.deepEqual(range.resolveRangeTiles(source.get(grown)), [
        [0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1], [3, 1],
    ]);

    const limited = set(grown, range.setForwardExtendRange({ min: null, max: 0.5 }));
    assert.equal(range.resolveForwardExtend(source.get(limited)), 0.5);
    assert.equal(range.resolveRangeTiles(source.get(limited)), base);
    const cleared = set(limited, range.clearForwardExtendRange());
    assert.equal(range.resolveForwardExtend(source.get(cleared)), 1.5);

    const changed = set(cleared, range.setTiles([[2, 1], [3, 1], [4, 1]]));
    assert.deepEqual(range.resolveRange(source.get(changed)), [
        { type: "BOX", offset: [-1, 4], halfExtents: [0.5, 2.5] },
    ]);
    const turned = set(changed, setDirection("RIGHT"));
    assert.deepEqual(range.resolveRangeTiles(source.get(turned)), [
        [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
    ]);
    assert.deepEqual(range.resolveRange(source.get(turned)), [
        { type: "BOX", offset: [4, 1], halfExtents: [2.5, 0.5] },
    ]);
    const restored = set(turned, range.setTiles(definition.range.tiles));
    const shortened = set(restored, range.setForwardExtendContribution(entry(-1)));
    assert.deepEqual(range.resolveRangeTiles(source.get(shortened)), [[0, 0]]);
    const removed = set(shortened, range.removeForwardExtendContribution("extend"));
    assert.equal(range.resolveForwardExtend(source.get(removed)), 0);
    assert.equal(range.resolveRangeTiles(source.get(removed)), base);
    assert.equal(range.resolveRangeTiles(before), base);
});

test("Range validates both configured and replacement tiles, including empty and negative offsets", () => {
    assert.throws(() => battle([{
        definition: { id: "invalid", hooks: Hooks.empty(), range: { tiles: [[1.5, 0]] } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }]), TypeError);
    assert.throws(() => range.setTiles([[Infinity, 1]]), TypeError);
    const initial = battle([{
        definition: { id: "empty", hooks: Hooks.empty(), range: { tiles: [] } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }]);
    const source = units.ref(get(initial, 0));
    assert.deepEqual(source.get(initial).range.tiles, []);
    const updated = units.update(initial, source, range.setTiles([[-2, -3]]));
    assert.deepEqual(source.get(updated).range.tiles, [[-2, -3]]);
});

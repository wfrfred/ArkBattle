// Contract: [capability](../../docs/architecture/capability.md#range).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../helpers/battle.js";
import { Hooks } from "../../dist/core/hook.js";
import * as units from "../../dist/core/unit/index.js";
import * as range from "../../dist/core/unit/capability/range/index.js";
import { setDirection } from "../../dist/core/unit/capability/occupancy/index.js";
import { fromTiles } from "../../dist/core/geometry/range.js";

test("Range publishes only the current relative tiles and preserves configured and historical range", () => {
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
    assert.equal(range.hasRangeDefinition(bare), false);
    assert.equal(range.hasRange(first), true);
    assert.equal(range.hasRange(get(initial, 2)), false);
    assert.equal(first.range.tiles, base);
    assert.equal(second.range.tiles, base);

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
    assert.equal(current.occupancy, first.occupancy);
    assert.equal(current.position, first.position);
    assert.equal(changed.events, initial.events);
    assert.equal(changed.execution, initial.execution);
    assert.equal(units.update(changed, source, range.setTiles(tiles)), changed);

    for (const [direction, offsets] of [
        ["RIGHT", [[3, 0], [0, -1]]],
        ["LEFT", [[-3, 0], [0, 1]]],
        ["UP", [[0, 3], [1, 0]]],
        ["DOWN", [[0, -3], [-1, 0]]],
    ]) {
        const turned = units.update(changed, source, setDirection(direction));
        const self = source.get(turned);
        assert.equal(self.range.tiles, tiles, "orientation does not rewrite relative tiles");
        assert.deepEqual(fromTiles(self.range.tiles, self.occupancy.direction).map(shape => shape.offset.map(value => value + 0)), offsets);
    }

    const empty = units.update(changed, source, range.setTiles([]));
    assert.equal(range.hasRange(source.get(empty)), true);
    assert.deepEqual(source.get(empty).range.tiles, []);
    const restored = units.update(empty, source, range.setTiles(source.get(empty).definition.range.tiles));
    assert.equal(source.get(restored).range.tiles, base);
    assert.equal(source.get(changed).range.tiles, tiles);
    assert.deepEqual(source.get(empty).range.tiles, []);
});

test("Range validates both configured and replacement tiles, including empty and negative offsets", () => {
    for (const tiles of [null, [[1.5, 0]], [[Infinity, 1]], [[1, 2, 3]], [[0]], new Array(1)]) {
        assert.throws(() => battle([{
            definition: { id: "invalid", hooks: Hooks.empty(), range: { tiles } },
            hooks: Hooks.empty(), initial: {}, position: [1, 1],
        }]), TypeError);
        assert.throws(() => range.setTiles(tiles), TypeError);
    }
    const initial = battle([{
        definition: { id: "empty", hooks: Hooks.empty(), range: { tiles: [] } },
        hooks: Hooks.empty(), initial: {}, position: [1, 1],
    }]);
    const source = units.ref(get(initial, 0));
    assert.deepEqual(source.get(initial).range.tiles, []);
    const updated = units.update(initial, source, range.setTiles([[-2, -3]]));
    assert.deepEqual(source.get(updated).range.tiles, [[-2, -3]]);
});

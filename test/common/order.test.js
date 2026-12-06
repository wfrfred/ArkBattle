// Contract: [api-conventions](../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { prioritize, sort, topK } from "../../dist/core/common/collection/order.js";

test("sorting and TopK preserve earlier candidates when priorities are equal", () => {
    const candidates = [
        { id: "first", value: 3 },
        { id: "best", value: 1 },
        { id: "second", value: 3 },
        { id: "middle", value: 2 },
    ];
    const compare = (left, right) => left.value - right.value;

    assert.deepEqual(sort(candidates, compare).map(value => value.id),
        ["best", "middle", "first", "second"]);
    assert.deepEqual(topK(candidates, 3, compare).map(value => value.id),
        ["best", "middle", "first"]);
    assert.deepEqual(candidates.map(value => value.id), ["first", "best", "second", "middle"]);
});

test("prioritize preserves the matching prefix order without stabilizing nonmatches", () => {
    const ordered = ["G1", "G2", "G3", "F1", "F2"];
    assert.deepEqual(prioritize(ordered, value => value.startsWith("F")), ["F1", "F2", "G3", "G1", "G2"]);
    assert.deepEqual(ordered, ["G1", "G2", "G3", "F1", "F2"]);
    assert.deepEqual(prioritize(ordered.values(), () => true), ordered);
    assert.deepEqual(prioritize(ordered, () => false), ordered);
    assert.deepEqual(prioritize([], () => true), []);
});

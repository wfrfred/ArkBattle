// Contract: [api-conventions](../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { chain, prioritize, sort, topK } from "../../dist/core/common/collection/order.js";

test("sorting and TopK use chained priorities and preserve stable source order and input", () => {
    const candidates = [
        { id: "later", priority: 2, distance: 0 },
        { id: "first tie", priority: 1, distance: 2 },
        { id: "nearest", priority: 1, distance: 1 },
        { id: "second tie", priority: 1, distance: 2 },
    ];
    const compare = chain(
        (a, b) => a.priority - b.priority,
        (a, b) => a.distance - b.distance,
    );

    assert.deepEqual(sort(candidates, compare).map(value => value.id),
        ["nearest", "first tie", "second tie", "later"]);
    assert.deepEqual(topK(candidates, 2, compare).map(value => value.id),
        ["nearest", "first tie"]);
    assert.deepEqual(topK(candidates, 1, (a, b) => a.priority - b.priority).map(value => value.id),
        ["first tie"]);
    assert.deepEqual(candidates.map(value => value.id), ["later", "first tie", "nearest", "second tie"]);
});

test("prioritize preserves the matching prefix order without stabilizing nonmatches", () => {
    const ordered = ["G1", "G2", "G3", "F1", "F2"];
    const prioritized = prioritize(ordered, value => value.startsWith("F"));
    assert.deepEqual(prioritized.slice(0, 2), ["F1", "F2"]);
    assert.deepEqual(prioritized.slice(2).sort(), ["G1", "G2", "G3"]);
    assert.deepEqual(ordered, ["G1", "G2", "G3", "F1", "F2"]);
    assert.deepEqual(prioritize(ordered.values(), () => true), ordered);
    assert.deepEqual(prioritize(ordered, () => false), ordered);
    assert.deepEqual(prioritize([], () => true), []);
});

test("chain compares through ties and stops on the first decisive comparison", () => {
    const visits = [];
    const compare = chain(
        (left, right) => {
            visits.push("priority");
            return left.priority - right.priority;
        },
        (left, right) => {
            visits.push("distance");
            return left.distance - right.distance;
        },
        (left, right) => {
            visits.push("age");
            return left.age - right.age;
        },
    );
    const base = { priority: 2, distance: 4, age: 5 };

    assert.equal(compare(base, { priority: 1, distance: 6, age: 7 }), 1);
    assert.deepEqual(visits, ["priority"]);
    visits.length = 0;
    assert.equal(compare(base, { priority: 2, distance: 7, age: 7 }), -3);
    assert.deepEqual(visits, ["priority", "distance"]);
    visits.length = 0;
    assert.equal(compare(base, { priority: 2, distance: 4, age: 7 }), -2);
    assert.deepEqual(visits, ["priority", "distance", "age"]);
    visits.length = 0;
    assert.equal(compare(base, { ...base }), 0);
    assert.deepEqual(visits, ["priority", "distance", "age"]);
    assert.equal(chain(() => NaN, () => -1)(base, base), -1);
});

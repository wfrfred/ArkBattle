// Contract: [api-conventions](../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { chain, prioritize, sort, topK } from "../../dist/core/common/collection/order.js";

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

test("chain retains comparator tie-breaks and stable source order in sort and topK", () => {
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
});

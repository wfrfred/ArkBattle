// Contract: [api-conventions](../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../dist/core/common/query.js";
import { topK } from "../../dist/core/common/collection/order.js";

test("queries preserve source order and repeat with independent cursors", () => {
    const visits = [];
    const query = create(() => [3, 1, 2][Symbol.iterator]());
    const selected = query.filter(value => {
        visits.push(value);
        return value > 1;
    }).map(value => value * 10);

    assert.deepEqual(visits, []);
    assert.deepEqual(selected.toArray(), [30, 20]);
    assert.deepEqual(selected.toArray(), [30, 20]);
    assert.deepEqual(visits, [3, 1, 2, 3, 1, 2]);

    const first = query[Symbol.iterator]();
    const second = query[Symbol.iterator]();
    assert.equal(first.next().value, 3);
    assert.equal(first.next().value, 1);
    assert.equal(second.next().value, 3);
});

test("nested queries preserve order and stop reading when their consumer finishes", () => {
    const visits = [];
    const query = create(function* () {
        try {
            for (const value of [1, 2, 3]) {
                visits.push(value);
                yield value;
            }
        } finally {
            visits.push("closed");
        }
    });
    const selected = query.flatMap(value => [value, -value]);

    assert.deepEqual(selected.take(3).toArray(), [1, -1, 2]);
    assert.deepEqual(visits, [1, 2, "closed"]);
    assert.deepEqual(selected.toArray(), [1, -1, 2, -2, 3, -3]);
});

test("concat starts each source only when its predecessor is exhausted and the consumer pulls again", () => {
    const visits = [];
    function* source(name, values) {
        visits.push(name);
        try {
            for (const value of values) {
                visits.push(value);
                yield value;
            }
        } finally {
            visits.push(`${name} closed`);
        }
    }

    const query = create(() => {
        visits.push("first factory");
        return source("first", [1, 2]);
    })
        .concat(() => {
            visits.push("second factory");
            return source("second", ["x", "y"]);
        })
        .concat(() => {
            visits.push("third factory");
            return source("third", [true]);
        });

    assert.deepEqual(query.take(0).toArray(), []);
    assert.deepEqual(visits, []);
    assert.equal(query.some(value => value === 1), true);
    assert.deepEqual(visits, ["first factory", "first", 1, "first closed"]);
    visits.length = 0;

    assert.deepEqual(query.take(2).toArray(), [1, 2]);
    assert.deepEqual(visits, ["first factory", "first", 1, 2, "first closed"]);
    visits.length = 0;

    assert.deepEqual(query.take(3).toArray(), [1, 2, "x"]);
    assert.deepEqual(visits, ["first factory", "first", 1, 2, "first closed", "second factory", "second", "x", "second closed"]);
    visits.length = 0;

    const cursor = query[Symbol.iterator]();
    assert.deepEqual(visits, []);
    assert.deepEqual(cursor.next(), { value: 1, done: false });
    assert.deepEqual(cursor.next(), { value: 2, done: false });
    assert.deepEqual(visits, ["first factory", "first", 1, 2]);
    assert.deepEqual(cursor.next(), { value: "x", done: false });
    assert.deepEqual(cursor.next(), { value: "y", done: false });
    assert.deepEqual(cursor.next(), { value: true, done: false });
    cursor.return();
    assert.deepEqual(visits, [
        "first factory", "first", 1, 2, "first closed",
        "second factory", "second", "x", "y", "second closed",
        "third factory", "third", true, "third closed",
    ]);
    assert.deepEqual(query.toArray(), [1, 2, "x", "y", true]);
});

test("distinct preserves the first candidate for each key across concatenated sources and per iterator", () => {
    const first = { id: "a", priority: 2 };
    const duplicate = { id: "a", priority: 0 };
    const second = { id: "b", priority: 1 };
    const third = { id: "c", priority: 3 };
    const candidates = create(() => [first, duplicate][Symbol.iterator]())
        .concat(() => [duplicate, second])
        .concat(() => [second, third])
        .distinct(value => value.id);

    const left = candidates[Symbol.iterator]();
    const right = candidates[Symbol.iterator]();
    assert.equal(left.next().value, first);
    assert.equal(left.next().value, second);
    assert.equal(right.next().value, first);
    assert.equal(right.next().value, second);
    assert.equal(left.next().value, third);
    assert.equal(right.next().value, third);
    assert.equal(left.next().done, true);
    assert.equal(right.next().done, true);
    assert.deepEqual(candidates.toArray(), [first, second, third]);
    assert.deepEqual(candidates.take(2).toArray(), [first, second]);
    assert.deepEqual(topK(candidates, 3, (a, b) => a.priority - b.priority), [second, first, third]);
});

test("distinct closes its source when the consumer or key function stops iteration", () => {
    let closed = 0;
    const source = create(function* () {
        try {
            yield 1;
            yield 1;
            yield 2;
        } finally {
            closed++;
        }
    });
    assert.equal(source.distinct(value => value).some(value => value === 1), true);
    assert.equal(closed, 1);
    assert.throws(() => source.distinct(() => { throw new Error("key"); }).toArray(), /key/);
    assert.equal(closed, 2);
});

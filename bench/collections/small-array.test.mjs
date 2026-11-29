import assert from "node:assert/strict";
import { test } from "node:test";
import { smallArrayCandidate } from "./small-array.mjs";

test("small array preserves identities, insertion order and prior versions", () => {
    const empty = smallArrayCandidate.create();
    const first = { id: 1 };
    const second = { id: 1 };
    const a = { n: 1 };
    const b = { n: 2 };
    const initial = empty.set(first, a).set(second, b);
    assert.equal(initial.size, 2);
    assert.equal(initial.has(first), true);
    assert.equal(initial.has({ id: 1 }), false);
    assert.equal(initial.get(first), a);
    assert.equal(initial.get(second), b);
    assert.equal(initial.set(first, a), initial);
    assert.equal(initial.delete({ id: 1 }), initial);
    const iterator = initial.values();
    assert.equal(iterator.next().value, a);
    const replaced = initial.set(first, b);
    const reinserted = replaced.delete(first).set(first, a);
    assert.deepEqual([...replaced.keys()], [first, second]);
    assert.deepEqual([...reinserted.keys()], [second, first]);
    assert.deepEqual([...iterator], [b]);
    assert.deepEqual(
        [...initial.entries()],
        [
            [first, a],
            [second, b],
        ],
    );
    assert.deepEqual(
        [...empty.set(second, a).set(first, b).entries()],
        [
            [second, a],
            [first, b],
        ],
    );
    const pair = initial.entries().next().value;
    pair[1] = b;
    assert.equal(initial.get(first), a);
    assert.equal(empty.size, 0);
});

test("small array uses SameValueZero keys and Object.is unchanged values", () => {
    const empty = smallArrayCandidate.create();
    const initial = empty.set(NaN, undefined).set(-0, -0);
    assert.equal(initial.has(NaN), true);
    assert.equal(initial.get(NaN), undefined);
    assert.equal(initial.set(NaN, undefined), initial);
    assert.equal(initial.has(0), true);
    assert.equal(initial.size, 2);
    assert.deepEqual([...initial.keys()], [NaN, 0]);
    const changed = initial.set(0, 0);
    assert.notEqual(changed, initial);
    assert.ok(Object.is(initial.get(-0), -0));
    assert.ok(Object.is(changed.get(0), 0));
    assert.equal(changed.size, 2);
    assert.equal(changed.delete(NaN).has(NaN), false);
});

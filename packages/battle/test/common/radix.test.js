import assert from "node:assert/strict";
import { test } from "node:test";
import { radixMap } from "../../dist/core/common/collection/radix.js";

function equalEntries(actual, expected) {
    assert.equal(actual.size, expected.size);
    assert.deepEqual([...actual], [...expected]);
    assert.deepEqual([...actual.keys()], [...expected.keys()]);
    assert.deepEqual([...actual.values()], [...expected.values()]);
    for (const [key, value] of expected) {
        assert.equal(actual.has(key), true);
        assert.ok(Object.is(actual.get(key), value));
    }
}

test("radix map preserves SameValueZero keys, exact values and registration order", () => {
    const first = { id: 1 };
    const second = { id: 1 };
    const action = () => {};
    const symbol = Symbol("key");
    const entries = [
        [first, "first"],
        [second, "second"],
        [action, null],
        [null, undefined],
        [undefined, false],
        [NaN, NaN],
        [-0, -0],
        [symbol, symbol],
        [1n, "bigint"],
        [1, "number"],
        ["1", "string"],
    ];
    const initial = entries.reduce((map, [key, value]) => map.set(key, value), radixMap());
    const expected = new Map(entries);
    const oldIterator = initial.entries();
    equalEntries(initial, expected);
    assert.equal(initial.has({ id: 1 }), false);
    assert.equal(initial.get({ id: 1 }), undefined);
    assert.equal(initial.has(null), true);
    assert.equal(initial.get(null), undefined);
    assert.equal(initial.delete("absent"), initial);
    assert.equal(initial.set(null, undefined), initial);
    assert.equal(initial.set(NaN, NaN), initial);
    assert.equal(initial.set(+0, -0), initial);
    assert.ok(Object.is(initial.get(+0), -0));

    const replaced = initial.set(-0, +0);
    const reinserted = replaced.delete(first).set(first, "new value");
    assert.notEqual(replaced, initial);
    assert.ok(Object.is(replaced.get(+0), +0));
    assert.equal(initial.get(first), "first");
    assert.equal(reinserted.get(first), "new value");
    assert.deepEqual([...oldIterator], [...expected]);
    expected.set(+0, +0);
    expected.delete(first);
    expected.set(first, "new value");
    equalEntries(reinserted, expected);

    const thisArg = [];
    reinserted.forEach(function (value, key, map) {
        assert.equal(this, thisArg);
        assert.equal(map, reinserted);
        this.push([key, value]);
    }, thisArg);
    assert.deepEqual(thisArg, [...expected]);
});

test("radix map updates and forks agree with native Map across random histories", () => {
    const keys = Array.from({ length: 192 }, (_, id) => ({ id: id % 11 }));
    keys.push(null, undefined, -0, NaN, "name", Symbol("name"));
    const values = [undefined, null, -0, +0, NaN, true, { value: "shared" }];
    let actual = radixMap();
    let expected = new Map();
    const history = [[actual, expected]];
    let seed = 17;

    for (let i = 0; i < 3000; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        if (i % 67 === 0) {
            [actual, expected] = history[seed % history.length];
        }
        const key = keys[(seed >>> 8) % keys.length];
        const nextExpected = new Map(expected);
        let next;
        if ((seed & 3) === 0) {
            next = actual.delete(key);
            assert.equal(next === actual, !expected.has(key));
            nextExpected.delete(key);
        } else {
            const value = values[(seed >>> 24) % values.length];
            next = actual.set(key, value);
            assert.equal(next === actual, expected.has(key) && Object.is(expected.get(key), value));
            nextExpected.set(key, value);
        }
        actual = next;
        expected = nextExpected;
        assert.equal(actual.size, expected.size);
        assert.equal(actual.has(key), expected.has(key));
        assert.ok(Object.is(actual.get(key), expected.get(key)));
        if (i % 31 === 0) {
            equalEntries(actual, expected);
            history.push([actual, expected]);
        }
    }
    equalEntries(actual, expected);
    for (const [saved, reference] of history) {
        equalEntries(saved, reference);
    }
});

test("radix map preserves sparse slots and shallow history after long key churn", () => {
    const anchor = { id: "anchor" };
    const start = radixMap().set(anchor, 0);
    let current = start;
    const snapshots = [];
    const boundaries = new Set([30, 31, 32, 1022, 1023, 1024, 32766, 32767, 32768]);

    for (let i = 0; i <= 32768; i++) {
        const key = { id: i };
        const added = current.set(key, i);
        if (boundaries.has(i)) {
            snapshots.push([added, key, i]);
        }
        current = added.delete(key);
        assert.equal(current.size, 1);
        assert.equal(current.get(anchor), 0);
        assert.equal(current.has(key), false);
    }

    for (const [snapshot, key, value] of snapshots) {
        assert.deepEqual(
            [...snapshot],
            [
                [anchor, 0],
                [key, value],
            ],
        );
        assert.equal(snapshot.get(key), value);
    }
    const fresh = { id: "new" };
    const shallowFork = start.set(fresh, "small slot, large token");
    const sparse = current.set(fresh, "large slot, large token");
    assert.deepEqual(
        [...shallowFork],
        [
            [anchor, 0],
            [fresh, "small slot, large token"],
        ],
    );
    assert.deepEqual(
        [...sparse],
        [
            [anchor, 0],
            [fresh, "large slot, large token"],
        ],
    );
    assert.deepEqual([...start], [[anchor, 0]]);
    assert.deepEqual([...current], [[anchor, 0]]);

    const emptied = sparse.delete(anchor).delete(fresh);
    assert.equal(emptied.size, 0);
    assert.deepEqual([...emptied], []);
    assert.deepEqual(
        [...emptied.set(anchor, 2).set(fresh, 3)],
        [
            [anchor, 2],
            [fresh, 3],
        ],
    );
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { nativeMap } from "../../dist/core/common/collection/persistent-map.js";
import { smallArrayMap } from "../../dist/core/common/collection/small-array.js";

for (const [name, create] of [
    ["native", nativeMap],
    ["small-array", smallArrayMap],
]) {
    test(`${name} map preserves SameValueZero keys, Object.is values, order and history`, () => {
        const a = { id: 1 };
        const b = { id: 1 };
        const absent = { id: 1 };
        const empty = create();
        const initial = empty
            .set(a, "first")
            .set(b, undefined)
            .set(NaN, NaN)
            .set(-0, -0)
            .set(null, 5)
            .set(undefined, 6);
        assert.equal(empty.size, 0);
        assert.equal(initial.size, 6);
        assert.equal(initial.has(a), true);
        assert.equal(initial.has(b), true);
        assert.equal(initial.has(absent), false);
        assert.equal(initial.has(NaN), true);
        assert.equal(initial.get(b), undefined);
        assert.equal(initial.get(-0), -0);
        assert.equal(initial.get(+0), -0);
        assert.equal(initial.get(null), 5);
        assert.equal(initial.get(undefined), 6);
        assert.equal(initial.set(a, "first"), initial);
        assert.equal(initial.set(b, undefined), initial);
        assert.equal(initial.set(NaN, NaN), initial);
        assert.equal(initial.set(+0, -0), initial);
        assert.equal(initial.delete(absent), initial);
        const keys = initial.keys();
        const values = initial.values();
        const iterator = initial[Symbol.iterator]();
        assert.deepEqual(iterator.next(), { value: [a, "first"], done: false });

        const replaced = initial.set(+0, 0).set(b, 2);
        const reinserted = replaced.delete(a).set(a, 3);
        const branch = initial.delete(b).set(absent, 4);

        assert.notEqual(replaced, initial);
        assert.notEqual(reinserted, replaced);
        assert.deepEqual([...keys], [a, b, NaN, 0, null, undefined]);
        assert.deepEqual([...values], ["first", undefined, NaN, -0, 5, 6]);
        assert.deepEqual(
            [...iterator],
            [
                [b, undefined],
                [NaN, NaN],
                [0, -0],
                [null, 5],
                [undefined, 6],
            ],
        );
        assert.deepEqual(
            [...reinserted],
            [
                [b, 2],
                [NaN, NaN],
                [0, 0],
                [null, 5],
                [undefined, 6],
                [a, 3],
            ],
        );
        assert.deepEqual(
            [...branch],
            [
                [a, "first"],
                [NaN, NaN],
                [0, -0],
                [null, 5],
                [undefined, 6],
                [absent, 4],
            ],
        );

        const context = [];
        reinserted.forEach(function (value, key, map) {
            assert.equal(this, context);
            assert.equal(map, reinserted);
            this.push([key, value]);
        }, context);
        assert.deepEqual(context, [...reinserted.entries()]);
    });

    test(`${name} map mixed immutable writes match native Map`, () => {
        const keys = Array.from({ length: 80 }, () => ({})).concat([NaN, null, undefined, -0, 0]);
        let actual = create();
        let expected = new Map();
        const history = [];
        let seed = 7;
        for (let i = 0; i < 2000; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const key = keys[seed % keys.length];
            expected = new Map(expected);
            if ((seed >>> 16) % 4 === 0) {
                actual = actual.delete(key);
                expected.delete(key);
            } else {
                const value = i % 13 === 0 ? undefined : i;
                actual = actual.set(key, value);
                expected.set(key, value);
            }
            assert.equal(actual.size, expected.size);
            assert.equal(actual.has(key), expected.has(key));
            assert.equal(actual.get(key), expected.get(key));
            if (i % 73 === 0) {
                assert.deepEqual([...actual], [...expected]);
                history.push([actual, expected]);
            }
        }
        for (const [state, reference] of history) {
            assert.deepEqual([...state.entries()], [...reference]);
        }
    });
}

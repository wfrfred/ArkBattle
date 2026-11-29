import assert from "node:assert/strict";
import { test } from "node:test";
import { candidates } from "./ordered.mjs";

for (const candidate of candidates) {
    test(`${candidate.id}: ordered identity, history and branch isolation`, () => {
        const empty = candidate.create();
        const a = { id: 1 };
        const b = { id: 1 }; // Same public ID, not the same Ref.
        const c = { id: 2 };
        const zero = { n: 0 };
        const initial = empty.set(a, zero).set(b, 2).set(c, 3);
        const iterator = initial.entries();
        const replaced = initial.set(b, 20);
        const reinserted = replaced.delete(a).set(a, 10);
        const branch = empty.set(c, 30).set(a, 100).set(b, 200);
        assert.equal(initial.get(a), zero);
        assert.equal(initial.has(a), true);
        assert.equal(initial.has({ id: 1 }), false);
        assert.equal(initial.get({ id: 1 }), undefined);
        assert.equal(initial.get(b), 2);
        assert.equal(initial.set(a, zero), initial);
        assert.equal(initial.delete({ id: 1 }), initial);
        assert.deepEqual(
            [...iterator],
            [
                [a, zero],
                [b, 2],
                [c, 3],
            ],
        );
        assert.deepEqual(
            [...reinserted.entries()],
            [
                [b, 20],
                [c, 3],
                [a, 10],
            ],
        );
        assert.deepEqual(
            [...branch.entries()],
            [
                [c, 30],
                [a, 100],
                [b, 200],
            ],
        );
        assert.deepEqual([...initial.values()], [zero, 2, 3]);
        assert.deepEqual([...initial.keys()], [a, b, c]);
        assert.equal(empty.size, 0);
        assert.equal(initial.size, 3);
        // The key contract includes primitive SameValueZero as well as Refs.
        const primitives = empty.set("a", 1).set(NaN, 2).set(-0, 3).set(0, 4);
        assert.equal(primitives.get(NaN), 2);
        assert.equal(primitives.get(0), 4);
        assert.equal(primitives.size, 3);
        assert.deepEqual(
            [...primitives.entries()],
            [
                ["a", 1],
                [NaN, 2],
                [0, 4],
            ],
        );
    });

    test(`${candidate.id}: ordered mixed updates agree with native Map`, () => {
        const keys = Array.from({ length: 80 }, (_, i) => ({ id: i % 9 }));
        let actual = candidate.create();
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
                actual = actual.set(key, i);
                expected.set(key, i);
            }
            assert.equal(actual.size, expected.size);
            assert.equal(actual.get(key), expected.get(key));
            if (i % 73 === 0) {
                assert.deepEqual([...actual.entries()], [...expected]);
                history.push([actual, expected]);
            }
        }
        for (const [state, reference] of history)
            assert.deepEqual([...state.entries()], [...reference]);
    });
}

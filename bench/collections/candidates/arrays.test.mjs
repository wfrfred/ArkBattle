import assert from "node:assert/strict";
import { test } from "node:test";
import { arrayBackends } from "./arrays.mjs";

const expectedEntries = (reference) => [...reference].sort(([a], [b]) => a - b);

function verify(store, reference) {
    const entries = expectedEntries(reference);
    assert.equal(store.size, reference.size);
    assert.deepEqual([...store.entries()], entries);
    assert.deepEqual(
        [...store.values()],
        entries.map(([, value]) => value),
    );
    assert.deepEqual(
        [...store.values((value) => ({ value }))],
        entries.map(([, value]) => ({ value })),
    );
    for (const [key, value] of reference) assert.ok(Object.is(store.get(key), value));
}

function random(seed) {
    return () => {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return seed >>> 0;
    };
}

for (const backend of arrayBackends) {
    test(`${backend.id}: sparse slots, boundaries and untouched snapshots`, () => {
        const keys = [
            0,
            1,
            31,
            32,
            63,
            64,
            127,
            128,
            1023,
            1024,
            32767,
            32768,
            2 ** 32,
            2 ** 40,
            Number.MAX_SAFE_INTEGER,
        ];
        let store = backend.create();
        const empty = store;
        const reference = new Map();
        for (const key of keys.toReversed()) {
            const value = key === 0 ? false : key === 1 ? null : { key };
            store = store.set(key, value);
            reference.set(key, value);
        }
        verify(store, reference);
        assert.equal(empty.size, 0);
        assert.deepEqual([...empty.entries()], []);
        for (const [key, value] of reference) assert.equal(store.set(key, value), store);

        const full = store;
        for (const key of keys) {
            store = store.delete(key);
            assert.equal(store.get(key), undefined);
            assert.equal(store.delete(key), store);
        }
        assert.equal(store.size, 0);
        assert.deepEqual([...store.entries()], []);
        verify(full, reference);
    });

    test(`${backend.id}: deterministic churn and historical version isolation`, () => {
        const next = random(401);
        let store = backend.create();
        const reference = new Map();
        const history = [];
        const sparseKeys = [2 ** 32 + 5, 2 ** 40 + 6, Number.MAX_SAFE_INTEGER];
        for (let i = 0; i < 1600; i++) {
            if (i % 40 === 0) history.push([store, new Map(reference)]);
            const key = i % 19 === 0 ? sparseKeys[next() % sparseKeys.length] : next() % 320;
            if (next() % 3 === 0) {
                const previous = store;
                store = store.delete(key);
                if (!reference.delete(key)) assert.equal(store, previous);
            } else {
                const value = next() % 5 === 0 ? NaN : { revision: i };
                store = store.set(key, value);
                reference.set(key, value);
                assert.equal(store.set(key, value), store);
            }
            assert.equal(store.get(key), reference.get(key));
            if (i % 23 === 0) verify(store, reference);
        }
        verify(store, reference);
        for (const [snapshot, expected] of history) verify(snapshot, expected);
        assert.equal(store.get(1_000_001), undefined);
        assert.equal(store.delete(1_000_001), store);
    });
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { treeBackends } from "./trees.mjs";

function verify(store, expected) {
    assert.equal(store.size, expected.size);
    const entries = [...expected].sort(([a], [b]) => a - b);
    assert.deepEqual([...store.entries()], entries);
    assert.deepEqual(
        [...store.values((value) => value)],
        entries.map(([, value]) => value),
    );
    for (const [key, value] of expected) assert.equal(store.get(key), value);
}

function random(seed) {
    return () => {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return seed >>> 0;
    };
}

for (const { id, create } of treeBackends) {
    test(`${id}: sparse keys, no-op identity and immutable forks`, () => {
        const empty = create();
        const maximum = Number.MAX_SAFE_INTEGER;
        const value = { marker: true };
        const original = empty.set(42, value).set(0, null).set(maximum, NaN);
        const fork = original.set(42, false).delete(0);
        const alternative = original.delete(42).set(2 ** 48, 0);

        verify(empty, new Map());
        verify(
            original,
            new Map([
                [42, value],
                [0, null],
                [maximum, NaN],
            ]),
        );
        verify(
            fork,
            new Map([
                [42, false],
                [maximum, NaN],
            ]),
        );
        verify(
            alternative,
            new Map([
                [0, null],
                [maximum, NaN],
                [2 ** 48, 0],
            ]),
        );
        assert.equal(original.set(42, value), original);
        assert.equal(original.set(maximum, NaN), original);
        assert.equal(original.delete(123), original);
        assert.equal(original.get(123), undefined);
        assert.deepEqual([...original.values()], [null, value, NaN]);
        assert.deepEqual(
            [...original.values((item) => typeof item)],
            ["object", "object", "number"],
        );
    });

    test(`${id}: monotone insertion and deletion rebalance down to empty`, () => {
        let store = create();
        const expected = new Map();
        for (let key = 0; key < 2048; key++) {
            store = store.set(key, key);
            expected.set(key, key);
        }
        const before = store;
        const snapshot = new Map(expected);
        verify(store, expected);

        // Ascending removal forces right-sibling rotations and merges;
        // reverse removal exercises the symmetric paths.
        for (const key of [
            ...Array.from({ length: 1024 }, (_, i) => i * 2),
            ...Array.from({ length: 1024 }, (_, i) => 2047 - i * 2),
        ]) {
            store = store.delete(key);
            expected.delete(key);
            assert.equal(store.size, expected.size);
            assert.equal(store.get(key), undefined);
            if (expected.size % 127 === 0) verify(store, expected);
        }
        verify(store, expected);
        verify(before, snapshot);
        verify(store.set(13, 7), new Map([[13, 7]]));
    });

    test(`${id}: random updates/deletions and historical version comparison`, () => {
        const next = random(0xa5e5d4f1);
        let store = create();
        const expected = new Map();
        const versions = [];

        for (let i = 0; i < 16000; i++) {
            const key = next() % 1600;
            if (next() % 3 !== 0) {
                const value = { revision: i };
                store = store.set(key, value);
                expected.set(key, value);
                assert.equal(store.get(key), value);
            } else {
                const before = store;
                const exists = expected.delete(key);
                store = store.delete(key);
                if (!exists) assert.equal(store, before);
                assert.equal(store.get(key), undefined);
            }
            assert.equal(store.size, expected.size);
            if (i % 541 === 0) {
                verify(store, expected);
                versions.push([store, new Map(expected)]);
            }
        }
        verify(store, expected);
        for (const [version, entries] of versions) verify(version, entries);
    });
}

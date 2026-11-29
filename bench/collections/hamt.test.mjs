import assert from "node:assert/strict";
import { test } from "node:test";
import { hamtBackends } from "./hamt.mjs";

function sorted(entries) {
    return [...entries].sort(([left], [right]) => left - right);
}

function check(store, expected) {
    assert.equal(store.size, expected.size);
    assert.deepEqual(sorted(store.entries()), sorted(expected.entries()));
    for (const [key, value] of expected) assert.ok(Object.is(store.get(key), value));
}

for (const { id, create } of hamtBackends) {
    test(`${id}: same-key updates, full-hash collisions and deletion preserve old branches`, () => {
        const empty = create();
        // These keys deliberately fold to the same 32-bit hash.
        const keys = [1, 2 ** 32, 2 ** 32 * 2 + 3, 2 ** 32 * 3 + 2];
        const [a, b, c, d] = keys;
        const first = empty.set(a, { value: 1 });
        const four = first.set(b, 2).set(c, 3).set(d, 4);
        const updated = four.set(b, 20).delete(c);
        const branch = four.delete(a).delete(b).delete(d);
        check(empty, new Map());
        check(first, new Map([[a, first.get(a)]]));
        check(
            four,
            new Map([
                [a, first.get(a)],
                [b, 2],
                [c, 3],
                [d, 4],
            ]),
        );
        check(
            updated,
            new Map([
                [a, first.get(a)],
                [b, 20],
                [d, 4],
            ]),
        );
        check(branch, new Map([[c, 3]]));
        assert.equal(branch.delete(c).size, 0);
        assert.equal(four.set(b, 2), four);
        assert.equal(four.delete(100), four);
        assert.equal(four.get(100), undefined);
        const special = empty.set(Number.MAX_SAFE_INTEGER, NaN).set(0, -0);
        assert.equal(special.set(Number.MAX_SAFE_INTEGER, NaN), special);
        assert.notEqual(special.set(0, 0), special);
        assert.ok(Object.is(special.get(0), -0));
    });

    test(`${id}: random updates, deletes and version forks agree with native Map`, () => {
        let seed = 0x1af3752d;
        function random() {
            seed ^= seed << 13;
            seed ^= seed >>> 17;
            seed ^= seed << 5;
            return seed >>> 0;
        }
        function randomKey() {
            const low = random() % 512;
            return random() % 4 === 0 ? low + 2 ** 32 * (random() % 128) : low;
        }

        let store = create();
        let reference = new Map();
        const versions = [[store, reference]];
        for (let i = 0; i < 4096; i++) {
            if (i % 97 === 0) {
                const [oldStore, oldReference] = versions[random() % versions.length];
                store = oldStore;
                reference = new Map(oldReference);
            }
            const key = randomKey();
            if (random() % 3 === 0) {
                const next = store.delete(key);
                if (!reference.delete(key)) assert.equal(next, store);
                store = next;
            } else {
                const value = random() % 4 === 0 ? (reference.get(key) ?? i) : { sequence: i };
                const next = store.set(key, value);
                if (reference.has(key) && Object.is(reference.get(key), value)) {
                    assert.equal(next, store);
                }
                reference.set(key, value);
                store = next;
            }
            assert.equal(store.size, reference.size);
            assert.ok(Object.is(store.get(key), reference.get(key)));
            if (i % 37 === 0) {
                check(store, reference);
                versions.push([store, new Map(reference)]);
            }
        }
        check(store, reference);
        for (const [oldStore, oldReference] of versions) check(oldStore, oldReference);
    });

    test(`${id}: dense insertion and alternating deletions exercise bitmap paths`, () => {
        let full = create();
        const expected = new Map();
        for (let i = 0; i < 2048; i++) {
            full = full.set(i, i);
            expected.set(i, i);
        }
        let reduced = full;
        for (let i = 0; i < 2048; i += 2) reduced = reduced.delete(i);
        check(full, expected);
        check(reduced, new Map([...expected].filter(([key]) => key % 2 === 1)));
        for (let i = 2047; i > 0; i -= 2) reduced = reduced.delete(i);
        assert.equal(reduced.size, 0);
        assert.deepEqual([...reduced.entries()], []);
    });
}

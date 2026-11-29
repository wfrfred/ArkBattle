// Contract: [api-conventions](../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Store } from "../../dist/core/common/collection/store.js";
import { nativeMap } from "../../dist/core/common/collection/persistent-map.js";
import { smallArrayMap } from "../../dist/core/common/collection/small-array.js";
import { radixMap } from "../../dist/core/common/collection/radix.js";

test("store writes preserve preceding versions, query snapshots and registration order", () => {
    const initial = Store.empty().add("a", 1).add("b", 2).add("c", 3);
    const candidates = initial.values();
    const replaced = initial.replace("b", 20);
    const removed = replaced.remove("a");

    assert.deepEqual(replaced.keys().toArray(), ["a", "b", "c"]);
    assert.deepEqual(replaced.values().toArray(), [1, 20, 3]);
    assert.deepEqual(removed.values().toArray(), [20, 3]);
    assert.deepEqual(candidates.toArray(), [1, 2, 3]);
});

for (const [name, create] of [
    ["native", nativeMap],
    ["small-array", smallArrayMap],
    ["radix-32", radixMap],
]) {
    test(`store with ${name} backend preserves key validation and private immutable versions`, () => {
        const a = { id: 1 };
        const b = { id: 1 };
        const missing = { id: 1 };
        const empty = Store.empty(create);
        const initial = empty.add(a, undefined).add(b, -0);
        const values = initial.values();
        const keys = initial.keys();
        assert.equal(empty.size, 0);
        assert.equal(initial.size, 2);
        assert.equal(initial.get(a), undefined);
        assert.equal(initial.get(b), -0);
        assert.equal(initial.replace(a, undefined), initial);
        assert.equal(initial.replace(b, -0), initial);
        assert.throws(() => initial.add(a, 1), /duplicate store key/);
        assert.throws(() => initial.replace(missing, 1), /unknown store key/);
        assert.throws(() => initial.remove(missing), /unknown store key/);

        const updated = initial.replace(b, 0).remove(a).add(a, 1);
        assert.deepEqual(updated.keys().toArray(), [b, a]);
        assert.deepEqual(updated.values().toArray(), [0, 1]);
        assert.deepEqual(keys.toArray(), [a, b]);
        assert.deepEqual(values.toArray(), [undefined, -0]);
        assert.deepEqual(values.toArray(), [undefined, -0]);
    });
}

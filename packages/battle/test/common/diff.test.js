import { test } from "node:test";
import assert from "node:assert/strict";
import { diff } from "../../dist/core/common/collection/diff.js";

test("classifies unique members using the first occurrence order of each source", () => {
    assert.deepEqual(diff([3, 2, 3, 1, 2, 4], [4, 5, 1, 5, 6, 4]), {
        removed: [3, 2],
        kept: [1, 4],
        added: [5, 6],
    });
});

test("uses set equality and preserves object identity with one-shot iterables", () => {
    const previous = { id: 1 };
    const kept = { id: 2 };
    const added = { id: 1 };
    function* before() {
        yield previous;
        yield kept;
        yield kept;
        yield NaN;
    }
    function* after() {
        yield added;
        yield NaN;
        yield kept;
        yield added;
    }

    assert.deepEqual(diff(before(), after()), {
        removed: [previous],
        kept: [kept, NaN],
        added: [added],
    });
    const result = diff([previous], [added]);
    assert.equal(result.removed[0], previous);
    assert.equal(result.added[0], added);
});

test("handles empty sources and leaves input collections unchanged", () => {
    const previous = new Set([2, 1]);
    const next = [1, 3, 1];
    assert.deepEqual(diff([], []), { removed: [], kept: [], added: [] });
    assert.deepEqual(diff(previous, []), { removed: [2, 1], kept: [], added: [] });
    assert.deepEqual(diff([], next), { removed: [], kept: [], added: [1, 3] });
    assert.deepEqual(diff(previous, previous), { removed: [], kept: [2, 1], added: [] });
    diff(previous, next);
    assert.deepEqual([...previous], [2, 1]);
    assert.deepEqual(next, [1, 3, 1]);
});

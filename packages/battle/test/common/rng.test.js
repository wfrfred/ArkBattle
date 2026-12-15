// Contract: [functional-core](../../../../docs/architecture/functional-core.md#查询与局部计算).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as rng from "../../dist/core/common/rng.js";

test("a seed can be reused and explicitly advanced with the original random sequence", () => {
    const first = rng.next(37);
    assert.deepEqual(first, { state: 1831565850, value: 0.5163109616842121 });
    assert.deepEqual(rng.next(37), first);
    const second = rng.next(first.state);
    assert.deepEqual(second, { state: 3663131663, value: 0.9970917752943933 });
    assert.deepEqual(rng.next(second.state), { state: 1199730180, value: 0.026310910237953067 });
    assert.deepEqual(rng.next(4294967295), { state: 1831565812, value: 0.8964226141106337 });
});

test("integer, probability, and weighted draws retain their legacy mapping and advance even for single outcomes", () => {
    const seed = 37;
    const state = 1831565850;
    assert.deepEqual(rng.int(seed, 10), { state, value: 5 });
    assert.deepEqual(rng.int(seed, -10, 0), { state, value: -5 });
    assert.deepEqual(rng.int(seed, 2 ** 32), { state, value: 2217538695 });
    assert.deepEqual(rng.int(seed, 1), { state, value: 0 });
    assert.deepEqual(rng.chance(seed, 0), { state, value: false });
    assert.deepEqual(rng.chance(seed, 1), { state, value: true });
    assert.deepEqual(rng.pick(seed, ["A", "B", "C", "D"]), { state, value: "C" });
    assert.deepEqual(rng.pick(seed, ["A"]), { state, value: "A" });
    assert.deepEqual(rng.weighted(seed, [["A", 0], ["B", 2], ["C", 1]]), { state, value: "B" });
    assert.deepEqual(rng.weighted(seed, [["A", 0], ["B", 1]]), { state, value: "B" });
});

test("sampling iterables is deterministic and draws without replacement only when a sample is requested", () => {
    const items = Object.freeze(["A", "B", "C", "D"]);
    const seed = 37;
    const first = rng.sample(seed, items.values(), 2);

    assert.deepEqual(first, { state: 3663131663, value: ["C", "D"] });
    assert.deepEqual(rng.sample(seed, items.values(), 2), first);
    assert.deepEqual(rng.sample(seed, items, 10), { state: 3031295993, value: ["C", "D", "A", "B"] });
    assert.deepEqual(rng.sample(seed, ["A"], 1), { state: 1831565850, value: ["A"] });
    assert.deepEqual(rng.shuffle(seed, items), { state: 1199730180, value: ["B", "A", "D", "C"] });
    assert.deepEqual(rng.shuffle(seed, ["A"]), { state: seed, value: ["A"] });
    assert.deepEqual(rng.shuffle(seed, []), { state: seed, value: [] });
    assert.deepEqual(rng.sample(first.state, [], 2), { state: first.state, value: [] });
    const unused = {
        [Symbol.iterator]() {
            assert.fail("zero-count sample must not enumerate items");
        },
    };
    assert.deepEqual(rng.sample(first.state, unused, 0), { state: first.state, value: [] });
});

test("invalid seeds, ranges, probabilities, weights and sample counts are rejected", () => {
    for (const seed of [-1, 2 ** 32, 0.5, NaN, Infinity]) {
        for (const draw of [
            () => rng.next(seed),
            () => rng.int(seed, 1),
            () => rng.chance(seed, 0),
            () => rng.pick(seed, ["A"]),
            () => rng.weighted(seed, [["A", 1]]),
            () => rng.shuffle(seed, []),
            () => rng.sample(seed, [], 0),
        ]) {
            assert.throws(draw, { name: "RangeError", message: "seed must be an unsigned 32-bit integer" });
        }
    }
    assert.deepEqual(rng.sample(-0, [], 0), { state: 0, value: [] });
    assert.throws(() => rng.int(37, 0), RangeError);
    assert.throws(() => rng.int(37, -1), RangeError);
    assert.throws(() => rng.int(37, 1, 1), RangeError);
    assert.throws(() => rng.int(37, 1.5, 2), RangeError);
    assert.throws(() => rng.int(37, 2 ** 32 + 1), RangeError);
    assert.throws(() => rng.int(37, 2 ** 53, 2 ** 53 + 2), RangeError);
    assert.throws(() => rng.pick(37, []), RangeError);
    for (const probability of [-0.01, 1.01, NaN, Infinity]) {
        assert.throws(() => rng.chance(37, probability), RangeError);
    }
    for (const weights of [[0], [-1], [NaN], [Infinity], [Number.MAX_VALUE, Number.MAX_VALUE], []]) {
        assert.throws(() => rng.weighted(37, weights.map((weight, value) => [value, weight])), RangeError);
    }
    for (const count of [-1, NaN, 0.5, Infinity, 2 ** 53]) {
        assert.throws(() => rng.sample(37, [], count), RangeError);
    }
});

// Contract: [functional-core](../../docs/architecture/functional-core.md#查询与局部计算).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as rng from "../../dist/core/battle/rng.js";
import * as seedRng from "../../dist/core/common/rng.js";
import { battle } from "../helpers/battle.js";

test("battle RNG wrappers advance only the seed and retain historical inputs", () => {
    const input = battle([], { rngState: 37 });
    const items = ["A", "B", "C", "D"];
    for (const [name, args] of [
        ["next", []],
        ["int", [10]],
        ["int", [-10, 0]],
        ["chance", [0]],
        ["chance", [1]],
        ["pick", [items]],
        ["weighted", [[["A", 0], ["B", 2], ["C", 1]]]],
        ["shuffle", [items]],
        ["sample", [items, 2]],
    ]) {
        const expected = seedRng[name](37, ...args);
        const result = rng[name](input, ...args);
        assert.deepEqual(result.value, expected.value);
        assert.deepEqual(result.state.execution, { ...input.execution, rngState: expected.state });
        assert.notEqual(result.state.execution, input.execution);
        for (const key of Object.keys(input).filter(key => key !== "execution")) {
            assert.equal(result.state[key], input[key]);
        }
        assert.deepEqual(rng[name](input, ...args), result);
    }
    assert.equal(input.execution.rngState, 37);
    const first = rng.next(input);
    const second = rng.next(first.state);
    assert.equal(first.value, 0.5163109616842121);
    assert.equal(second.value, 0.9970917752943933);
    assert.equal(second.state.execution.rngState, 3663131663);
    assert.equal(first.state.execution.rngState, 1831565850);
    assert.equal(input.execution.rngState, 37);
});

test("battle RNG wrappers return the identical state for a draw-free operation", () => {
    const input = battle([], { rngState: 37 });
    for (const result of [rng.shuffle(input, []), rng.shuffle(input, ["A"]), rng.sample(input, [], 2), rng.sample(input, ["A"], 0)]) {
        assert.equal(result.state, input);
        assert.equal(result.state.execution, input.execution);
    }
});

// Contract: [functional-core](../../../../docs/architecture/functional-core.md#查询与局部计算).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as rng from "../../dist/core/battle/rng.js";
import * as seedRng from "../../dist/core/common/rng.js";
import { battle } from "../helpers/battle.js";

test("battle RNG wrappers pass the seed along and retain historical inputs", () => {
    const input = battle([], { rngState: 37 });
    const choices = [["A", 0], ["B", 2], ["C", 1]];
    const expected = seedRng.weighted(37, choices);
    const chosen = rng.weighted(input, choices);
    assert.equal(chosen.value, expected.value);
    assert.equal(chosen.state.execution.rngState, expected.state);
    assert.deepEqual(rng.weighted(input, choices), chosen);

    assert.equal(input.execution.rngState, 37);
    const continued = rng.next(chosen.state);
    const next = seedRng.next(expected.state);
    assert.equal(continued.value, next.value);
    assert.equal(continued.state.execution.rngState, next.state);
    assert.equal(input.execution.rngState, 37);
});

test("battle RNG wrappers return the identical state for a draw-free operation", () => {
    const input = battle([], { rngState: 37 });
    assert.equal(rng.sample(input, ["A"], 0).state, input);
});

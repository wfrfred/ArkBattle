// Contract: [Offense](../../docs/architecture/capability.md#offense).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, get } from "../helpers/battle.js";
import { attribute } from "../helpers/attribute.js";
import { Hooks } from "../../dist/core/hook.js";
import { ref, update } from "../../dist/core/unit/index.js";
import * as offense from "../../dist/core/unit/capability/offense/index.js";
import * as modifier from "../../dist/core/common/modifier.js";
import * as rng from "../../dist/core/common/rng.js";

test("physical and arts hit rates use independent contributions and draw only below certainty", () => {
    const initial = battle([{
        hooks: Hooks.empty(), initial: {}, position: [0, 0],
        definition: { id: "attacker", hooks: Hooks.empty(), offense: { attack: attribute(100) } },
    }]);
    const source = ref(get(initial, 0));
    const rate = (state, type) => offense.resolveHitRate(state, source.get(state), type);
    const contribution = addition => ({ id: "adjustment", group: null, value: [modifier.create({ addition })] });
    assert.deepEqual([rate(initial, "PHYSICAL"), rate(initial, "ARTS")], [1, 1]);
    const physical = update(initial, source, offense.setHitRateContribution("PHYSICAL", contribution(-2)));
    const arts = update(physical, source, offense.setHitRateContribution("ARTS", contribution(-0.5)));
    assert.deepEqual([rate(arts, "PHYSICAL"), rate(arts, "ARTS")], [0, 0.5]);

    const zero = offense.sampleHit(arts, source.get(arts), "PHYSICAL");
    assert.equal(zero.value, "HIT_FAILED");
    assert.equal(zero.state.execution.rngState, rng.next(arts.execution.rngState).state);
    const expected = rng.chance(zero.state.execution.rngState, 0.5);
    const partial = offense.sampleHit(zero.state, source.get(zero.state), "ARTS");
    assert.equal(partial.value, expected.value ? "HIT" : "HIT_FAILED");
    assert.equal(partial.state.execution.rngState, expected.state);

    const removed = update(partial.state, source, offense.removeHitRateContribution("PHYSICAL", "adjustment"));
    assert.deepEqual([rate(removed, "PHYSICAL"), rate(removed, "ARTS")], [1, 0.5]);
    const increased = update(removed, source, offense.setHitRateContribution("PHYSICAL", contribution(1)));
    assert.equal(rate(increased, "PHYSICAL"), 1);
    const sure = offense.sampleHit(increased, source.get(increased), "PHYSICAL");
    assert.equal(sure.value, "HIT");
    assert.strictEqual(sure.state, increased);
});

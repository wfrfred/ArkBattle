// Contract: [Effect](../../../docs/architecture/effect.md), [Skill](../../../docs/architecture/skill.md#3-duration-与弹药).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { definition as skillDefinition } from "../../helpers/skill.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import { spareAmmo, resolveSpareAmmoProbability } from "../../../dist/core/effects/skill.js";

test("spare ammunition selects one effective cross-source probability without fallback from a disabled winner", () => {
    for (const invalid of [-0.1, 1.1, NaN, Infinity]) {
        assert.throws(() => spareAmmo(invalid), RangeError);
    }
    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), skill: { definition: skillDefinition() },
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    const probability = state => resolveSpareAmmoProbability(state, host.ref);
    assert.equal(probability(second.state), 0);

    const mild = effects.install(second.state, host.ref, spareAmmo(0.25), { ...effectInitial, source: first.ref });
    const strong = effects.install(mild.state, host.ref, spareAmmo(0.75), { ...effectInitial, source: second.ref });
    assert.equal(probability(strong.state), 0.75);
    const promoted = effects.setGroupPriority(strong.state, mild.value, 2);
    assert.equal(probability(promoted), 0.25);
    let state = effects.setEnabled(strong.state, strong.value, false);
    assert.equal(probability(state), 0);
    state = effects.remove(state, strong.value);
    assert.equal(probability(state), 0.25);
    state = effects.remove(state, mild.value);
    assert.equal(probability(state), 0);
    assert.equal(resolveSpareAmmoProbability(state, null), 0);
});

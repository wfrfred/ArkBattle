// Contract: [Effect](../../../docs/architecture/effect.md#标准属性效果).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { attribute } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as effects from "../../../dist/core/effect/index.js";
import { weaken } from "../../../dist/core/effects/attribute.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as offense from "../../../dist/core/unit/capability/offense/index.js";
import { update } from "../../../dist/core/unit/index.js";

test("weaken competes across sources by strength while multiplying ordinary attack reduction independently", () => {
    assert.throws(() => weaken(-0.25), RangeError);

    const host = spawn(battle(), {
        id: "host", hooks: Hooks.empty(), offense: { attack: attribute(100) },
    }, [1, 1]);
    const first = spawn(host.state, { id: "source", hooks: Hooks.empty() }, [2, 1]);
    const second = spawn(first.state, { id: "source", hooks: Hooks.empty() }, [3, 1]);
    let state = update(second.state, host.ref, offense.setAttackContribution({
        id: "ordinary-attack-reduction", group: null, value: [modifier({ multiplier: -0.2 })],
    }));
    const attack = current => offense.resolveAttack(current, host.ref.get(current));
    assert.equal(attack(state), 80);

    const mild = effects.install(state, host.ref, weaken(0.25), { ...effectInitial, source: first.ref });
    assert.equal(attack(mild.state), 60);
    const strong = effects.install(mild.state, host.ref, weaken(0.5), { ...effectInitial, source: second.ref });
    assert.equal(attack(strong.state), 40);

    state = effects.remove(strong.state, strong.value);
    assert.equal(attack(state), 60);
    state = effects.remove(state, mild.value);
    assert.equal(attack(state), 80);
});

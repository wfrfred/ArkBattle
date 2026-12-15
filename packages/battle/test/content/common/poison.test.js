// Contract: [Content shared poison](../../../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create as poison } from "../../../dist/content/common/effects/poison.js";
import { targetApplied } from "../../../dist/core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { forHost, ref, setEnabled } from "../../../dist/core/effect/index.js";
import { remove } from "../../../dist/core/unit/index.js";
import { battle } from "../../helpers/battle.js";
import { attribute, vitality } from "../../helpers/attribute.js";
import { advanceTo, target } from "../../helpers/scenario.js";

test("Poison keeps power, source and pulse progress on refresh, pausing only pulses while disabled", () => {
    const source = target(battle(), [1, 1], { side: { value: "ALLY" } });
    const other = target(source.state, [2, 1], { side: { value: "ALLY" } });
    const pulses = [];
    const receiver = target(other.state, [3, 1], {
        vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
        hooks: Hooks.empty().set(targetApplied, {
            id: "poison/request",
            priority: 0,
            invoke(battle, context) {
                pulses.push([battle.tick, context.application.hpLoss]);
                assert.equal(context.request.attackHit, null);
                assert.equal(context.request.source, null);
                assert.equal(context.request.killer, source.ref);
                assert.equal(context.request.attackType, "BUFF");
                assert.equal(context.request.applyWay, "NONE");
                return { state: battle, value: undefined };
            },
        }),
    });

    let state = poison("poison", 100, 90)(receiver.state, source.ref, receiver.ref);
    const start = state.tick;
    state = advanceTo(state, start + 50);
    state = poison("poison", 200, 90)(state, other.ref, receiver.ref);
    state = remove(state, source.ref, { reason: "RETREAT" });
    const effect = ref(forHost(state, receiver.ref).find(effect => effect.definition.id === "poison"));
    state = advanceTo(setEnabled(state, effect, false), start + 65);
    state = advanceTo(setEnabled(state, effect, true), start + 141);
    assert.deepEqual(pulses, [30, 75, 105, 135].map(offset => [start + offset, 50]));
    assert.equal(effect.get(state), undefined);
});

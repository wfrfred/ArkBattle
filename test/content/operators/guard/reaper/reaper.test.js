// Contract: [Reaper](../../../../../docs/content/operators/guard/reaper/highmore.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "./scenario.js";
import { advanceTo, advanceUntil, target } from "../../../../helpers/scenario.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { dodge } from "../../../../../dist/core/effects/protection/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";

test("Reaper attacks all targets but restores only its capacity per output window, including dodged outputs", () => {
    const host = setup({ module: { id: "uniequip_002_highmo", level: 1 } });
    const first = target(host.state, [3, 0]);
    const second = target(first.state, [3, 1]);
    const third = target(second.state, [3, 2]);
    const initial = { source: second.ref, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" } };
    let state = install(third.state, second.ref, dodge(1, ["PHYSICAL"]), initial).state;
    state = install(state, third.ref, dodge(1, ["PHYSICAL"]), { ...initial, source: third.ref }).state;
    state = applyAdjustment(state, { source: null, killer: null, target: host.ref, delta: -500 }, null).state;
    const before = host.ref.get(state).vitality.health.hp;
    state = advanceUntil(state, s => first.ref.get(s).vitality.health.hp < 10000, 30);
    assert.equal(second.ref.get(state).vitality.health.hp, 10000);
    assert.equal(third.ref.get(state).vitality.health.hp, 10000);
    const outcomes = state.events.filter(event => event.type === "DAMAGE");
    assert.equal(outcomes.length, 3);
    assert.equal(outcomes.filter(event => event.amount === 0).length, 2);
    const at = state.tick;
    state = advanceTo(state, at + 2);
    assert.equal(host.ref.get(state).vitality.health.hp, before + 60);
    state = advanceTo(state, at + 5);
    assert.equal(host.ref.get(state).vitality.health.hp, before + 60);
    state = advanceTo(state, at + 6);
    assert.equal(host.ref.get(state).vitality.health.hp, before + 120);
});

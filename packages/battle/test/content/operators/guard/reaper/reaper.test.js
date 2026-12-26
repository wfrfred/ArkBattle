// Contract: [Reaper](../../../../../../../docs/content/operators/guard/reaper/README.md#分支特性与一级模组).
import assert from "node:assert/strict";
import { test } from "node:test";
import { setup, entelechia } from "./scenario.js";
import { advanceTo, advanceUntil, chargeAndRequest, target } from "../../../../helpers/scenario.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { install } from "../../../../../dist/core/effect/index.js";
import { dodge } from "../../../../../dist/core/effects/protection/index.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { hasExecution, resolveAttackPeriod, resolveSpeed } from "../../../../../dist/core/unit/capability/action/index.js";
import { modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { invisible } from "../../../../../dist/core/effects/visibility.js";
import { remove, setPosition, update } from "../../../../../dist/core/unit/index.js";

test("Reaper clears cooldown only when the first strike finds no targets", () => {
    const host = setup({ skillIndex: 0 });
    const victim = target(host.state, [3, 1]);
    const started = step(modify(victim.state, host.ref, host.parameters.skill.sp.cost.default, false).state, []);
    const firstHit = advanceUntil(started, state => victim.ref.get(state).vitality.health.hp < 10000, 30);

    function replaceAfterMiss(state) {
        const outside = update(state, victim.ref, setPosition([6, 1]));
        const cancelled = advanceUntil(outside, current => current.events.some(event =>
            event.type === "ACTION_CANCELLED" && event.execution.host === host.ref), 20);
        return target(cancelled, [3, 1]).state;
    }

    const attacking = state => hasExecution(state, host.ref, null);
    assert.ok(attacking(step(replaceAfterMiss(started), [])));
    const restarted = advanceUntil(replaceAfterMiss(firstHit), attacking, 40);
    assert.equal(restarted.tick, started.tick + resolveAttackPeriod(host.ref.get(started)));
});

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

test("REA-Y counts concealed air enemies on current S3 tiles but excludes neutral candles", () => {
    const host = entelechia(2, { module: { id: "uniequip_003_etlchi", level: 1 } });
    const ground = target(host.state, [4, 1]);
    const air = target(ground.state, [4, 0], { layer: { type: "AIR" } });
    let state = install(air.state, air.ref, invisible, {
        source: air.ref, scopes: [], resistable: false, durable: false, enabled: true, expiration: { type: "INFINITE" },
    }).state;
    state = chargeAndRequest(state, host.ref, host.parameters.skill.sp.cost.default);
    const base = host.parameters.attributes.attackSpeed + 100;
    state = advanceTo(state, 16);
    assert.equal(resolveSpeed(host.ref.get(state)), base + 12);
    state = remove(state, air.ref, { reason: "SCRIPT" });
    state = advanceTo(state, 30);
    assert.equal(resolveSpeed(host.ref.get(state)), base + 12);
    state = advanceTo(state, 31);
    assert.equal(resolveSpeed(host.ref.get(state)), base);
});

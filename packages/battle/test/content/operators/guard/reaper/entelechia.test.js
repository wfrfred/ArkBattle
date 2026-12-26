// Contract: [Entelechia](../../../../../../../docs/content/operators/guard/reaper/entelechia.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { entelechia } from "./scenario.js";
import { advanceTo, advanceUntil, chargeAndRequest, near, placeOperator, target } from "../../../../helpers/scenario.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { hitCount } from "../../../../../dist/content/common/effects/hit-count.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { damageReduction, damageBlockOnce, isUndead } from "../../../../../dist/core/effects/protection/index.js";
import { coldForAlly } from "../../../../../dist/core/effects/abnormal/index.js";
import { liftoff } from "../../../../../dist/core/effects/liftoff.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as units from "../../../../../dist/core/unit/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { lossCommitting, resolveMaxHp, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/vitality/index.js";

function maxHp(unit) {
    return resolveMaxHp(unit.definition.vitality, unit.vitality);
}

function attach(state, host, definition) {
    return effects.install(state, host, definition, {
        source: host, scopes: [], expiration: { type: "INFINITE" }, enabled: true, resistable: false, durable: false,
    }).state;
}

function adjust(state, target, delta) {
    return applyAdjustment(state, { source: null, killer: null, target, delta }, null).state;
}

function candles(state) {
    return units.all(state).filter(unit => unit.definition.id === "enemy_5601_entlec").toArray();
}

test("Blocked S1 strikes still heal and apply a phased DOT, without stealing or recursively recovering", () => {
    const host = entelechia(0);
    const enemy = target(host.state, [3,1]);
    let state = attach(enemy.state, enemy.ref, damageBlockOnce());
    state = attach(state, enemy.ref, damageBlockOnce());
    state = attach(state, host.ref, coldForAlly);
    state = adjust(state, host.ref, -500);
    const before = host.ref.get(state).vitality.health.hp;
    state = skills.modify(state, host.ref, host.parameters.skill.sp.cost.default, false).state;
    state = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 20);
    const first = state.events.find(e => e.type === "DAMAGE").tick;
    state = advanceTo(state, state.tick + 1);
    assert.ok(state.events.some(e => e.type === "DAMAGE" && e.tick === first + 1));
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    state = advanceTo(state, first + 30);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 10000);
    assert.equal(host.ref.get(state).vitality.health.hp, before + 100);
    state = advanceTo(state, first + 31);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 9800);
    state = advanceTo(state, first + 34);
    assert.equal(maxHp(host.ref.get(state)), host.parameters.attributes.maxHp);
    assert.equal(host.ref.get(state).vitality.health.hp, before + 100);
});

test("extraction skips active hit-count life and resumes when the same enemy changes back", () => {
    const host = entelechia(0);
    const enemy = target(host.state, [3, 1]);
    const mode = attach(enemy.state, enemy.ref, hitCount);
    const strike = { source: host.ref, target: enemy.ref, attackHit: "HIT", parameters: parameters(500, "TRUE") };
    const first = damage(mode, strike).state;
    assert.equal(enemy.ref.get(first).vitality.health.hp, 9999);
    const ordinary = effects.removeMatching(first, enemy.ref, effect => effect.definition === hitCount);
    const second = damage(ordinary, strike).state;
    assert.ok(maxHp(enemy.ref.get(second)) < 10000);
});

test("Y regeneration tracks the last remaining DOT, independently of stolen max HP", () => {
    const host = entelechia(0, { module: { id: "uniequip_003_etlchi", level: 3 } });
    const first = target(host.state, [3, 0]);
    const second = target(first.state, [3, 2]);
    let state = advanceUntil(second.state, s => maxHp(second.ref.get(s)) < 10000, 20);
    const maximum = host.parameters.attributes.maxHp + 240;
    assert.equal(maxHp(host.ref.get(state)), maximum);
    near(resolveRecoverySpeed(state, host.ref.get(state)), maximum * 0.035);
    const dot = effects.forHost(state, first.ref).find(effect => effect.definition.id === "entelechia/bleeding");
    state = effects.setEnabled(state, effects.ref(dot), false);
    near(resolveRecoverySpeed(state, host.ref.get(state)), maximum * 0.035);
    state = units.remove(state, first.ref, { reason: "SCRIPT" });
    state = effects.clear(state, second.ref);
    assert.equal(resolveRecoverySpeed(state, host.ref.get(state)), 0);
    assert.equal(maxHp(host.ref.get(state)), maximum);
});

test("Replenishment triggers at exactly 25%, spends its own undead and resets on deployment", () => {
    const host = entelechia(0, { module: { id: "uniequip_002_etlchi", level: 3 }, potential: 3 });
    const unit = host.ref.get(host.state);
    const maximum = maxHp(unit);
    let state = adjust(host.state, host.ref, -maximum * 0.75);
    state = advanceTo(state, 1);
    assert.equal(host.ref.get(state).vitality.health.hp, maximum);
    assert.equal(isUndead(state, host.ref), false);
    const hit = { source: null, target: host.ref, attackHit: null, parameters: parameters(1000 + host.parameters.attributes.defense) };
    state = damage(state, hit).state;
    near(host.ref.get(state).vitality.health.hp, maximum - 750);
    state = damage(state, { ...hit, parameters: parameters(10000, "TRUE") }).state;
    assert.equal(host.ref.get(state), undefined);
    const next = placeOperator(state, unit.definition, [2,1]);
    state = damage(next.state, { ...hit, target: next.ref, parameters: parameters(10000, "TRUE") }).state;
    assert.equal(next.ref.get(state).vitality.health.hp, 1);
    state = advanceTo(state, state.tick + 1);
    near(next.ref.get(state).vitality.health.hp, 1 + maximum * 0.9);
});

test("S2 locks the latest ally and overlaps pulses, adding air targets only while flying", () => {
    const host = entelechia(1);
    const token = { side: { value: "ALLY" }, profession: { base: "TOKEN", sub: null, extra: [] } };
    const older = target(host.state, [6,1], token);
    const ally = target(older.state, [4,1], { ...token, blocker: host.ref.get(host.state).definition.blocker });
    const unclassified = target(ally.state, [7,1], { side: { value: "ALLY" } });
    const ground = target(unclassified.state, [3,1], { vitality: vitality(50000) });
    const air = target(ground.state, [3,1], { layer: { type: "AIR" } });
    let state = chargeAndRequest(air.state, host.ref, host.parameters.skill.sp.cost.default);
    state = advanceTo(state, 15);
    assert.equal(maxHp(ground.ref.get(state)), 50000);
    state = advanceTo(state, 16);
    assert.equal(maxHp(ground.ref.get(state)), 50000 - 150);
    assert.equal(air.ref.get(state).vitality.health.hp, 10000);
    state = attach(state, ally.ref, liftoff);
    state = advanceTo(state, 31);
    assert.equal(maxHp(ground.ref.get(state)), 50000 - 300);
    near(air.ref.get(state).vitality.health.hp, 10000 - 75 - host.parameters.attributes.attack * 1.95);
    assert.equal(state.events.some(event => event.type === "ACTION_RELEASED"), false);
    state = units.remove(state, ally.ref, { reason: "SCRIPT" });
    const distant = target(state, [6,1]);
    state = advanceTo(distant.state, 46);
    assert.equal(distant.ref.get(state).vitality.health.hp, 10000);
});

test("S3 attacks both the enemy and its snapshot, transferring the full floor through true mitigation even on overkill", () => {
    const host = entelechia(2);
    const enemy = target(host.state, [4,1], { vitality: vitality(20000, { defense: attribute(9999) }) });
    let state = adjust(enemy.state, enemy.ref, -5000);
    state = attach(state, enemy.ref, damageReduction("TRUE", 100));
    state = chargeAndRequest(state, host.ref, host.parameters.skill.sp.cost.default);
    state = advanceUntil(state, s => candles(s).length > 0, 15);
    const [candle] = candles(state);
    assert.equal(maxHp(candle), 9000);
    const power = resolveAttack(state, host.ref.get(state));
    state = adjust(state, candle.ref, -8980);
    state = damage(state, { source: enemy.ref, target: candle.ref, attackHit: null, parameters: parameters(500, "TRUE") }).state;
    assert.equal(candle.ref.get(state).vitality.health.hp, 20);
    state = advanceUntil(state, s => !candle.ref.get(s), 15);
    const direct = state.events.find(e => e.type === "DAMAGE" && e.target === enemy.ref && e.damageType === "PHYSICAL");
    const transfer = state.events.find(e => e.type === "DAMAGE" && e.damageType === "TRUE");
    near(direct.amount, power * 0.05);
    near(transfer.amount, power * 0.35);
    assert.equal(maxHp(host.ref.get(state)), host.parameters.attributes.maxHp + 75);
});

test("Each S3 strikes the enemy first, then both casters’ candles once each", () => {
    const host = entelechia(2);
    const other = placeOperator(host.state, host.ref.get(host.state).definition, [3,1]);
    const enemy = target(other.state, [4,1], { vitality: vitality(50000) });
    let state = chargeAndRequest(enemy.state, host.ref, host.parameters.skill.sp.cost.default);
    state = chargeAndRequest(state, other.ref, host.parameters.skill.sp.cost.default);
    state = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE"), 30);
    const [first, second] = candles(state);
    const strikes = state.events.filter(e => e.type === "DAMAGE" && e.damageType === "PHYSICAL");
    const round = [enemy.ref, first.ref, second.ref];
    assert.deepEqual(strikes.map(e => e.target), [...round, ...round]);
});

test("Candle DOT relays its arts result as a fixed no-source hit while the original controls HP commitment", () => {
    const host = entelechia(2);
    const enemy = target(host.state, [3,1], {
        vitality: vitality(50000, { resistance: attribute(50) }),
        hooks: Hooks.empty().set(lossCommitting, {
            id: "test/relay", priority: 0,
            invoke(state, context, value) {
                if (context.type !== "DAMAGE" || context.basis.type !== "TRUE") return { state, value };
                assert.equal(context.request.source, null);
                assert.equal(context.request.killer.get(state).definition.id, "enemy_5601_entlec");
                assert.equal(context.request.hitRecovery, false);
                assert.equal(context.request.attackHit, null);
                assert.equal(context.received.type, "FIXED");
                assert.ok(context.forbidden.has("MISS") && context.forbidden.has("BLOCKED"));
                return { state, value: { ...value, hp: context.previous.hp - 1 } };
            },
        }),
    });
    let state = chargeAndRequest(enemy.state, host.ref, host.parameters.skill.sp.cost.default);
    state = advanceUntil(state, s => candles(s).length > 0, 15);
    const [candle] = candles(state);
    state = units.update(state, enemy.ref, units.setPosition([7,1]));
    state = advanceUntil(state, s => s.events.some(e => e.type === "DAMAGE" && e.damageType === "ARTS"), 55);
    const dot = state.events.find(e => e.type === "DAMAGE" && e.damageType === "ARTS");
    assert.equal(dot.target, candle.ref);
    assert.equal(dot.amount, 100);
    assert.equal(state.events.find(e => e.type === "DAMAGE" && e.damageType === "TRUE").amount, 1);
    assert.equal(enemy.ref.get(state).vitality.health.hp, 49997);
    state = units.remove(state, enemy.ref, { reason: "SCRIPT" });
    assert.equal(candle.ref.get(state), undefined);
});

test("S3 snapshots the three highest current HP targets and clears all owners’ candles at skill end", () => {
    const host = entelechia(2);
    const wounded = target(host.state, [3,1]);
    let state = adjust(wounded.state, wounded.ref, -9000);
    for (const hp of [2000, 3000, 4000]) {
        state = target(state, [3,1], { vitality: vitality(hp) }).state;
    }
    const other = placeOperator(state, host.ref.get(state).definition, [5,1]);
    const distant = target(other.state, [6,1]);
    state = chargeAndRequest(distant.state, host.ref, host.parameters.skill.sp.cost.default);
    state = chargeAndRequest(state, other.ref, host.parameters.skill.sp.cost.default);
    state = advanceUntil(state, s => candles(s).length > 0, 15);
    assert.deepEqual(candles(state).map(maxHp).sort((a,b) => a-b), [1200,1800,2400,6000]);
    state = skills.finish(state, skills.ref(host.ref.get(state).skill.activation));
    assert.equal(other.ref.get(state).skill.activation.lifecycle, "ACTIVE");
    assert.equal(candles(state).length, 0);
});

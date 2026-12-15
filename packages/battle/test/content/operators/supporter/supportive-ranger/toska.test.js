// Contract: [Toska](../../../../../../../docs/content/operators/supporter/supportive-ranger/toska.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { attribute } from "../../../../helpers/attribute.js";
import {
    advanceTo,
    advanceUntil,
    chargeAndRequest,
    near,
    target,
} from "../../../../helpers/scenario.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { create as opening } from "../../../../../dist/content/common/actions/startup.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { isStunned } from "../../../../../dist/core/effects/abnormal/index.js";
import { isBarrier } from "../../../../../dist/core/effects/protection/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import * as actions from "../../../../../dist/core/unit/capability/action/index.js";
import {
    resolveAttack,
    setAttackContribution,
} from "../../../../../dist/core/unit/capability/offense/index.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { setContribution } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { remove, update } from "../../../../../dist/core/unit/index.js";
import { setup } from "./scenario.js";

function friend(
    state,
    position,
    { initial = 0, capacity = 10, begin = false, accepts, passive = false } = {},
) {
    const start = opening("ally/startup", 2);
    return target(state, position, {
        side: { value: "ALLY" },
        profession: { base: "GUARD", sub: "FIGHTER", extra: [] },
        offense: { attack: attribute(100) },
        action: {
            speed: attribute(100),
            interval: attribute(30),
            engagementAttack: null,
            definitions: begin ? [start] : [],
            select: (state) => ({ state, value: [] }),
        },
        skill: {
            definition: {
                id: "ally/toggle",
                sp: {
                    initial,
                    capacity,
                    recovery: { type: "NONE" },
                    recoverySpeed: attribute(0),
                    recoveryMultiplier: attribute(1),
                },
                initialize: (state) => ({ state, value: { mode: false } }),
                activation: passive
                    ? null
                    : {
                          trigger: "MANUAL",
                          startup: begin ? start.id : null,
                          requirement: 10,
                          cost: 10,
                          ignoreRestrictions: [],
                          accepts,
                          initialize: () => ({
                              state: {},
                              duration: { type: "TIME", durationTicks: 0 },
                          }),
                          onStart: (state, _host, _self, skill) =>
                              skills.setState(state, skill, { mode: !skill.get(state).state.mode }),
                      },
            },
        },
    });
}

const hp = (state, host) => host.get(state).vitality.health.hp;
const sp = (state, host) => host.get(state).skill.sp.value;
const atk = (state, host) => resolveAttack(state, host.get(state));
const trigger = (state, host, slot) =>
    effects.forHost(state, host).some((e) => e.definition.id === `toska/s${slot}-trigger`);
const shield = (state, host) => effects.forHost(state, host).find(isBarrier)?.state.amount;
const hit = (state, target, power, type = "TRUE", source = null) =>
    damage(state, { source, target, attackHit: null, parameters: parameters(power, type) });
const boost = (addition) =>
    setAttackContribution({ id: "test/boost", group: null, value: [modifier({ addition })] });

test("S1 locks low HP allies, snapshots on attachment and shields the incoming hit before T1 healing and HP loss", () => {
    const host = setup(0);
    const first = friend(host.state, [3, 1]);
    const second = friend(first.state, [4, 1]);
    const third = friend(second.state, [3, 2]);
    const attacker = target(third.state, [7, 1]);
    let state = hit(attacker.state, first.ref, 2000).state;
    state = chargeAndRequest(state, host.ref, 12);
    state = advanceTo(state, 11);
    assert.equal(trigger(state, first.ref, 1), false);
    state = update(state, host.ref, boost(100));
    state = advanceTo(state, 12);
    assert.equal(trigger(state, first.ref, 1), true);
    assert.equal(trigger(state, host.ref, 1), false);
    state = update(state, host.ref, boost(-100));
    state = advanceTo(state, 36);
    state = hit(state, first.ref, 10, "ELEMENTAL").state;
    assert.equal(trigger(state, first.ref, 1), true);
    const result = hit(state, first.ref, (host.power + 100) * 2.5 + 20, "TRUE", attacker.ref);
    state = result.state;
    assert.equal(result.value.received.amount, 20);
    assert.equal(hp(state, first.ref), 7990 + host.power - 100 - 20);
    assert.equal(sp(state, host.ref), 2);
    assert.ok(isStunned(state, attacker.ref));
});

test("S1 keeps the larger remaining shield, resets its decay, and survives source retreat", () => {
    const host = setup(0);
    const ally = friend(host.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(ally.state, host.ref, 12), 36);
    const result = hit(state, ally.ref, 100);
    assert.equal(result.value.received.reason, "BLOCKED");
    const balance = host.power * 2.5 - 100;
    near(shield(result.state, ally.ref), balance);
    state = update(result.state, host.ref, boost(-500));
    state = advanceTo(chargeAndRequest(state, host.ref, 12), 48);
    state = effects.clear(state, ally.ref);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = hit(state, ally.ref, 50).state;
    near(shield(state, ally.ref), balance - 50);
    state = advanceTo(state, 79);
    near(shield(state, ally.ref), balance * 0.9 - 50);
    assert.equal(hp(state, ally.ref), 10000);
});

test("T2 locks one imprint for the next normal shot and samples the blast at impact, including camouflage", () => {
    const host = setup(0);
    const ally = friend(host.state, [3, 1]);
    const main = target(ally.state, [4, 1]);
    let state = advanceTo(chargeAndRequest(main.state, host.ref, 12), 42);
    assert.ok(projectiles.all(state).some(() => true));
    const hits = [];
    const hooks = Hooks.empty().set(targetApplied, {
        id: "test/observe",
        priority: 0,
        invoke(state, { request, basis }) {
            hits.push([
                request.source,
                request.killer,
                request.attackType,
                request.applyWay,
                request.attackHit,
                basis.power,
            ]);
            return { state, value: undefined };
        },
    });
    const hidden = target(state, [5.55, 1], { hooks });
    state = effects.install(hidden.state, hidden.ref, camouflage, {
        source: null,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
    state = update(state, host.ref, boost(200));
    state = advanceTo(state, 48);
    assert.equal(hp(state, hidden.ref), 10000 - host.power - 200);
    assert.equal(atk(state, hidden.ref), 8);
    assert.deepEqual(hits[0].slice(0, 4), [host.ref, host.ref, "NORMAL", "RANGED"]);
    assert.notEqual(hits[0][4], null);
    state = update(
        state,
        hidden.ref,
        setContribution("resistance", {
            id: "test/res",
            group: null,
            value: [modifier({ addition: 50 })],
        }),
    );
    state = advanceTo(state, 77);
    assert.equal(hits.length, 1);
    state = step(state, []);
    assert.deepEqual(hits[1], [host.ref, host.ref, "BUFF", "NONE", null, host.power * 0.8]);
    near(hp(state, hidden.ref), 10000 - host.power - 200 - host.power * 0.4);
    state = advanceTo(state, 100);
    const mainHp = hp(state, main.ref);
    const hiddenHp = hp(state, hidden.ref);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceTo(state, 107);
    assert.equal(hp(state, main.ref), mainHp - host.power - 200);
    assert.equal(hp(state, hidden.ref), hiddenHp);
    state = advanceTo(state, 108);
    assert.deepEqual(hits[2], [null, host.ref, "BUFF", "NONE", null, host.power * 0.8]);
});

test("T2 refreshes the stronger fixed input without restarting its one-second cadence", () => {
    const host = setup(0);
    const enemy = target(host.state, [4, 1]);
    let state = advanceTo(chargeAndRequest(enemy.state, host.ref, 12), 48);
    for (const difference of [100, -100]) {
        state = hit(state, host.ref, 1).state;
        state = update(state, host.ref, boost(difference));
        state = chargeAndRequest(state, host.ref, 12);
        state = advanceUntil(
            state,
            (s) =>
                s.events.some((e) => e.type === "DAMAGE" && e.amount === host.power + difference),
            100,
        );
        const next = 47 + 30 * Math.ceil((state.tick - 47) / 30);
        state = advanceTo(state, next + 1);
        near(state.events.find((e) => e.type === "DAMAGE").amount, (host.power + 100) * 0.8);
    }
});

test("S2 retargets at release, waits for the projectile, then distinguishes availability from a blocked startup", () => {
    const host = setup(1);
    const old = friend(host.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(old.state, host.ref, 5), 24);
    const latest = friend(state, [7, 1], {
        initial: 10,
        begin: true,
        accepts: (state) => state.tick >= 50,
    });
    const passive = friend(latest.state, [4, 1], { passive: true });
    state = update(
        passive.state,
        latest.ref,
        actions.setRestriction({ id: "test/blocked", group: null, value: { allows: () => false } }),
    );
    state = advanceTo(state, 39);
    assert.equal(trigger(state, latest.ref, 2), false);
    state = step(state, []);
    assert.equal(trigger(state, latest.ref, 2), true);
    assert.equal(trigger(state, old.ref, 2), false);
    state = advanceTo(state, 51);
    assert.equal(actions.resolveSpeed(latest.ref.get(state)), 100);
    state = step(state, []);
    assert.equal(actions.resolveSpeed(latest.ref.get(state)), 150);
    assert.equal(trigger(state, latest.ref, 2), false);
    assert.equal(skills.canActivate(state, latest.ref.get(state).skill.ref, null), false);
    state = advanceTo(state, 58);
    assert.equal(skills.startupExecution(latest.ref.get(state)), null);
    assert.equal(sp(state, latest.ref), 10);
    state = update(state, latest.ref, actions.removeRestriction("test/blocked"));
    state = advanceTo(state, 63);
    assert.equal(skills.startupExecution(latest.ref.get(state)), null);
    state = step(state, []);
    assert.ok(skills.startupExecution(latest.ref.get(state)));
    state = advanceTo(state, 66);
    assert.equal(sp(state, latest.ref), 0);
    assert.equal(latest.ref.get(state).skill.definition.activation.trigger, "MANUAL");
    assert.equal(latest.ref.get(state).skill.state.mode, true);
    assert.equal(sp(state, host.ref), 0);
});

test("S2 consumes a paid switch once, retains the accelerated ally after retreat and retries each manual charge", () => {
    const host = setup(1);
    const ally = friend(host.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(ally.state, host.ref, 5), 66);
    state = chargeAndRequest(state, ally.ref, 10);
    assert.equal(sp(state, host.ref), 2);
    assert.equal(actions.resolveSpeed(ally.ref.get(state)), 150);
    state = effects.clear(state, ally.ref);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = skills.modify(state, ally.ref, 10, false).state;
    state = advanceTo(state, 72);
    assert.equal(sp(state, ally.ref), 10);
    state = step(state, []);
    assert.equal(sp(state, ally.ref), 0);
    assert.equal(ally.ref.get(state).skill.state.mode, false);
    state = advanceTo(state, 517);
    assert.equal(actions.resolveSpeed(ally.ref.get(state)), 100);
});

test("S3 charges only after the opening, reselects four projectiles and resumes the saved imprint after the mode ends", () => {
    const host = setup(2);
    const ally = friend(host.state, [3, 1]);
    const primary = target(ally.state, [4, 1]);
    let state = advanceTo(chargeAndRequest(primary.state, host.ref, 20), 24);
    assert.equal(sp(state, host.ref), 20);
    assert.equal(trigger(state, ally.ref, 3), false);
    state = step(state, []);
    assert.equal(sp(state, host.ref), 0);
    assert.equal(trigger(state, ally.ref, 3), true);
    assert.equal(atk(state, host.ref), host.power);
    assert.equal(actions.resolveSpeed(host.ref.get(state)), 180);
    for (let i = 0; i < 4; i++) state = target(state, [3, 1]).state;
    state = advanceTo(state, 27);
    assert.equal(projectiles.all(state).toArray().length, 4);
    state = advanceTo(state, 37);
    near(hp(state, primary.ref), 10000 - host.power * 2.2);
    assert.ok(isStunned(state, primary.ref));
    state = skills.finish(state, host.ref.get(state).skill.activation.ref);
    assert.equal(trigger(state, ally.ref, 3), true);
    state = advanceTo(state, 44);
    assert.equal(projectiles.all(state).toArray().length, 1);
    const nearby = target(state, [3.5, 1]);
    state = advanceUntil(nearby.state, (s) => hp(s, nearby.ref) < 10000, 10);
    assert.equal(hp(state, nearby.ref), 10000 - host.power);
    assert.equal(atk(state, nearby.ref), 8);
});

test("S3 ranks total SP capacity, transfers only after payment and leaves separate decaying bonuses", () => {
    const host = setup(2);
    const first = friend(host.state, [3, 1], { initial: 8 });
    const second = friend(first.state, [4, 1], { initial: 10, capacity: 20 });
    const fallback = friend(second.state, [3, 2], { initial: 10, passive: true });
    let state = advanceTo(chargeAndRequest(fallback.state, host.ref, 20), 25);
    assert.equal(trigger(state, first.ref, 3), true);
    assert.equal(skills.request(state, first.ref.get(state).skill.ref).value, false);
    state = advanceTo(state, 85);
    assert.equal(sp(state, first.ref), 10);
    assert.equal(sp(state, second.ref), 10);
    state = hit(state, first.ref, 3000).state;
    state = skills.request(state, first.ref.get(state).skill.ref).state;
    assert.equal(sp(state, first.ref), 0);
    assert.equal(sp(state, host.ref), 0);
    assert.ok(hp(state, first.ref) > 7000);
    assert.equal(trigger(state, first.ref, 3), false);
    assert.equal(trigger(state, second.ref, 3), true);
    near(atk(state, first.ref), 220);
    near(atk(state, host.ref), host.power * 2.2);
    state = advanceTo(state, 116);
    near(atk(state, first.ref), 212);
    assert.equal(sp(state, second.ref), 11);
    state = skills.request(state, second.ref.get(state).skill.ref).state;
    assert.equal(trigger(state, first.ref, 3), true);
    near(atk(state, first.ref), 212);
    near(atk(state, second.ref), 220);
    near(atk(state, host.ref), host.power * 2.2);
    state = effects.clear(state, first.ref);
    state = effects.clear(state, second.ref);
    state = effects.clear(state, host.ref);
    assert.equal(trigger(state, first.ref, 3), true);
    near(atk(state, second.ref), 220);
    near(atk(state, host.ref), host.power);
    state = remove(state, host.ref, { reason: "RETREAT" });
    assert.equal(trigger(state, first.ref, 3), false);
    state = advanceTo(state, 536);
    near(atk(state, first.ref), 100);
    assert.ok(atk(state, second.ref) > 100);
});

test("S3 retains a mark after expiry, forces it on the next cast, and stops without another recipient", () => {
    const host = setup(2);
    const ally = friend(host.state, [3, 1]);
    let state = advanceTo(chargeAndRequest(ally.state, host.ref, 20), 625);
    assert.equal(trigger(state, ally.ref, 3), true);
    assert.equal(host.ref.get(state).skill.activation, null);
    state = advanceTo(chargeAndRequest(state, host.ref, 20), 650);
    assert.equal(trigger(state, ally.ref, 3), false);
    near(atk(state, ally.ref), 220);
    near(atk(state, host.ref), host.power * 2.2);
});

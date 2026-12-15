// Contract: [魔王](../../../../../../../docs/content/operators/supporter/bard/civilight-eterna.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { applyAdjustment } from "../../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { healFree } from "../../../../../dist/core/effects/protection/index.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { deal, createRequest } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../../../dist/core/battle/resource/hp/decrease.js";
import { forHost, setStartedHook } from "../../../../../dist/core/effect/index.js";
import { bind } from "../../../../../dist/core/effects/abnormal/index.js";
import { damageBlockOnce } from "../../../../../dist/core/effects/protection/index.js";
import { camouflage } from "../../../../../dist/core/effects/visibility.js";
import { all } from "../../../../../dist/core/projectile/index.js";
import { cancel, finish, modify } from "../../../../../dist/core/unit/capability/skill/index.js";
import { hpRatio, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { setHook, update } from "../../../../../dist/core/unit/index.js";
import { civilightHost, ally, attach, hp, speed, attack, story } from "./scenario.js";

function hurt(state, target, amount) {
    return applyAdjustment(state, { source: null, killer: null, target, delta: -amount }).state;
}

test("Past Dust delays recovery, heals on first contact and S1 restores a spent particle after three seconds", () => {
    const host = civilightHost(0, story);
    const east = ally(host.state, [4, 3]);
    const north = ally(east.state, [3, 4]);
    let state = hurt(hurt(north.state, east.ref, 500), north.ref, 1000);
    state = attach(state, north.ref, healFree);
    state = advanceTo(modify(state, host.ref, 65, false).state, 2);
    const power = 426 * 1.08;
    near(hp(state, east.ref), 9500 + power * 0.3);
    near(speed(state, east.ref), 0);
    state = advanceTo(state, 32);
    near(speed(state, east.ref), power * 0.35 * 1.6);
    near(speed(state, north.ref), power * 0.35);
    state = advanceTo(state, 122);
    near(speed(state, north.ref), power * 0.35 * 1.6);
    near(hp(state, north.ref), 9000 + power * 0.35 * (3 + (1.6 * 2) / 30));
});

test("The deployed King's echo protects distant allies from Sarkaz true damage only while present", () => {
    const host = civilightHost(0, null, 5);
    const friend = ally(host.state, [8, 3]);
    const enemy = target(friend.state, [7, 3], { tags: { groups: [], filters: ["sarkaz"] } });
    const hit = createRequest({
        source: enemy.ref,
        target: friend.ref,
        attackHit: null,
        applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power: 100 } },
    });
    let state = deal(advanceTo(enemy.state, 1), hit).state;
    near(hp(state, friend.ref), 9915);
    state = deal(retreat(state, host.ref), hit).state;
    near(hp(state, friend.ref), 9815);
    assert.equal([...all(state)].length, 0);
});

test("S2 replaces the orbit, hits camouflaged airborne enemies and binds even blocked non-particle output", () => {
    const host = civilightHost(1);
    const friend = ally(host.state, [3, 4]);
    const enemy = target(friend.state, [4, 3], { layer: { type: "AIR" } });
    const distant = target(enemy.state, [8, 3]);
    let state = attach(distant.state, enemy.ref, camouflage);
    state = attach(state, distant.ref, damageBlockOnce());
    state = chargeAndRequest(state, host.ref, 35);
    near(attack(state, friend.ref), 10 + 399);
    const radii = (state, count, radius) => {
        const particles = [...all(state)];
        assert.equal(particles.length, count);
        for (const {
            position: [x, y],
        } of particles)
            near(Math.hypot(x - 3, y - 3), radius);
    };
    radii(state, 6, 1);
    state = advanceTo(state, 1);
    near(hp(state, enemy.ref), 10000 - 399 * 2.75);
    const bound = (state, target) =>
        forHost(state, target).some((e) => e.definition === bind && e.lifecycle === "ACTIVE");
    assert.ok(bound(state, enemy.ref));
    state = deal(
        state,
        createRequest({
            source: host.ref,
            target: distant.ref,
            attackHit: null,
            applyWay: "NONE",
            parameters: { type: "PHYSICAL", attack: { power: 100 } },
        }),
    ).state;
    assert.equal(hp(state, distant.ref), 10000);
    assert.ok(bound(state, distant.ref));
    state = advanceTo(state, 110);
    radii(state, 6, 2);
    assert.ok(!bound(state, distant.ref));
    state = finish(state, host.ref.get(state).skill.activation.ref);
    radii(state, 3, 2);
    near(attack(state, friend.ref), 10);
    radii(advanceTo(state, 210), 3, 1);
});

test("S3 encourages first, shares the weighted HP ratio immediately and every two seconds through heal-free", () => {
    const host = civilightHost(2);
    const friend = ally(host.state, [5, 4]);
    let state = attach(hurt(friend.state, friend.ref, 5000), friend.ref, healFree);
    state = attach(state, host.ref, damageBlockOnce());
    state = chargeAndRequest(state, host.ref, 55);
    const ratio = (1928 + 11928 / 2) / (1928 + 11928);
    near(hp(state, host.ref), 1928 * ratio);
    near(hp(state, friend.ref), 11928 * ratio);
    assert.ok(!state.events.some((e) => ["HEAL", "DAMAGE"].includes(e.type)));
    state = hurt(state, friend.ref, 1000);
    state = advanceTo(state, 60);
    assert.ok(hpRatio(host.ref.get(state)) > hpRatio(friend.ref.get(state)));
    state = advanceTo(state, 61);
    near(hpRatio(host.ref.get(state)), hpRatio(friend.ref.get(state)));
    near(speed(state, friend.ref), 399 * 0.9);
    state = finish(state, host.ref.get(state).skill.activation.ref);
    const unit = friend.ref.get(state);
    near(resolveMaxHp(unit.definition.vitality, unit.vitality), 10000);
    assert.equal(host.ref.get(state).range.tiles.length, 13);
});

test("S3 honors adjustment protection independently of ordinary damage reception", () => {
    const host = civilightHost(2);
    const friend = ally(host.state, [4, 3]);
    let state = hurt(friend.state, friend.ref, 5000);
    state = update(
        state,
        host.ref,
        setHook(decrease.receiving, {
            id: "test/adjustment",
            priority: 0,
            invoke(state, context, pending) {
                return {
                    state,
                    value:
                        context.type === "ADJUSTMENT"
                            ? decrease.cancel(pending, "BLOCKED", context.forbidden)
                            : pending,
                };
            },
        }),
    );
    state = chargeAndRequest(state, host.ref, 55);
    near(hp(state, host.ref), 1928);
    assert.ok(hpRatio(friend.ref.get(state)) > 0.5);
});

test("A single S3 particle can enhance multiple nearby allies without being spent", () => {
    const host = civilightHost(2);
    const east = ally(host.state, [4, 3]);
    const diagonal = ally(east.state, [4, 4]);
    const state = advanceTo(chargeAndRequest(diagonal.state, host.ref, 55), 31);
    near(speed(state, east.ref), 399 * 0.9 * 1.5);
    near(speed(state, diagonal.ref), 399 * 0.9 * 1.5);
});

test("Cancelling S2 during inspiration installation leaves only the three ordinary dust particles", () => {
    const host = civilightHost(1);
    const friend = ally(host.state, [4, 3]);
    const state = attach(friend.state, friend.ref, {
        id: "interrupt-song", group: null, initialize: () => ({}),
        onEnable: (battle, self) => setStartedHook(battle, self.ref, {
            id: "interrupt-song", priority: 0,
            accepts: (current, effect) => effect.get(current).definition.id === "attribute/encourage/attack",
            invoke(current) {
                const active = host.ref.get(current).skill.activation;
                return { state: cancel(current, active.ref), value: undefined };
            },
        }),
    });
    const ended = chargeAndRequest(state, host.ref, 35);
    assert.equal(host.ref.get(ended).skill.activation, null);
    assert.equal([...all(ended)].length, 3);
    near(attack(ended, friend.ref), 10);
});

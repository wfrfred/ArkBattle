// Contract: [Underflow](../../../../../docs/content/operators/defender/sentry-protector/underflow.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { acquire } from "../../../../../dist/core/battle/blocking/index.js";
import { sourceFormula, targetApplied } from "../../../../../dist/core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { forHost } from "../../../../../dist/core/effect/index.js";
import { sluggish } from "../../../../../dist/core/effects/abnormal/index.js";
import { Hooks } from "../../../../../dist/core/hook.js";
import * as projectiles from "../../../../../dist/core/projectile/index.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { appear, disappear } from "../../../../../dist/core/unit/capability/presence/index.js";
import { remove, setHook, update } from "../../../../../dist/core/unit/index.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { advanceUntil, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { blockableTarget, setup } from "./scenario.js";

const physical = e => e.type === "DAMAGE" && e.damageType === "PHYSICAL";
const arts = e => e.type === "DAMAGE" && e.damageType === "ARTS";

test("Underflow S2 selects blocked and directionally ordered targets at release, then directly hits the capped list", () => {
    const host = setup({ skillIndex: 1 });
    const blocked = blockableTarget(host.state, [1.35, 1]);
    const far = target(blocked.state, [5, 1], { layer: { type: "AIR" } });
    let state = acquire(far.state, host.ref, blocked.ref);
    state = chargeAndRequest(state, host.ref, host.parameters.skill.cost);
    state = advanceUntil(state, s => host.ref.get(s).action.actions.get("underflow/s2-attack").execution !== null, 20);

    state = update(update(state, blocked.ref, disappear()), blocked.ref, appear([6, 1]));
    const replacement = blockableTarget(state, [1.35, 1]);
    state = acquire(replacement.state, host.ref, replacement.ref);
    const nearAir = target(state, [2.7, 1], { layer: { type: "AIR" } });
    const middle = target(nearAir.state, [3.2, 1]);
    const outer = target(middle.state, [4, 1]);
    const side = target(outer.state, [3.2, 2]);
    state = advanceUntil(side.state, s => s.events.some(physical), 20);

    const hits = state.events.filter(physical);
    assert.deepEqual(hits.map(e => e.targetUnitId), [replacement.ref.id, nearAir.ref.id, middle.ref.id, blocked.ref.id]);
    assert.ok(state.events.some(e => e.type === "ACTION_RELEASED"));
    assert.equal(projectiles.all(state).some(p => p.definition.id === "projectile_chr_udflow"), false);
    for (const receiver of [replacement, nearAir, middle, blocked]) {
        assert.ok(forHost(state, receiver.ref).some(e => e.definition === sluggish));
    }
    for (const receiver of [far, side, outer]) {
        assert.ok(!forHost(state, receiver.ref).some(e => e.definition === sluggish));
    }
});

test("Underflow poison retains pulse phase through hits, doubles Arts power for seamonster, and survives source retreat", () => {
    const host = setup({ skillIndex: 1 });
    const requests = [];
    const enemyDefinition = {
        vitality: vitality(10000, { resistance: attribute(50, 0, 100) }),
        hooks: Hooks.empty().set(targetApplied, {
            id: "observe-poison",
            priority: 0,
            invoke(battle, { request }) {
                if (request.parameters.type === "ARTS") requests.push(request);
                return { state: battle, value: undefined };
            },
        }),
    };
    const normal = target(host.state, [3, 1], enemyDefinition);
    const sea = target(normal.state, [4, 1], {
        ...enemyDefinition,
        tags: { groups: [], filters: ["seamonster"] },
    });
    let state = update(sea.state, host.ref, setHook(sourceFormula, {
        id: "alter-calculated-attacks",
        priority: 0,
        invoke(battle, _context, parameters) {
            return { state: battle, value: { ...parameters, attack: { ...parameters.attack, power: 9999 } } };
        },
    }));
    state = update(state, host.ref, setHitRateContribution("PHYSICAL", {
        id: "no-physical-hit", group: null, value: [modifier({ finalScaler: 0 })],
    }));
    state = chargeAndRequest(state, host.ref, host.parameters.skill.cost);
    state = advanceUntil(state, s => s.events.some(e => e.type === "ACTION_RELEASED"), 20);
    const first = state.tick;
    assert.ok(state.events.filter(physical).length === 2);
    assert.ok(state.events.filter(physical).every(e => e.amount === 0));
    state = advanceUntil(state, s => s.events.some(arts), 40);
    assert.equal(state.tick, first + host.parameters.talent.intervalTicks);
    const check = source => {
        const hits = state.events.filter(arts);
        near(hits.find(e => e.targetUnitId === normal.ref.id).amount, host.parameters.talent.power * 0.5);
        near(hits.find(e => e.targetUnitId === sea.ref.id).amount, host.parameters.talent.seamonsterPower * 0.5);
        assert.equal(requests.length, 2);
        for (const request of requests) {
            assert.equal(request.source, source);
            assert.equal(request.killer, host.ref);
            assert.equal(request.attackHit, null);
            assert.equal(request.attackType, "NORMAL");
            assert.equal(request.applyWay, "NONE");
        }
        requests.length = 0;
    };
    check(host.ref);
    state = remove(state, host.ref, { reason: "RETREAT" });
    state = advanceUntil(state, s => s.events.some(arts), 31);
    assert.equal(state.tick, first + 2 * host.parameters.talent.intervalTicks);
    check(null);
    // A further pulse after the original duration proves that the hit refreshed the poison.
    state = advanceUntil(state, s => s.events.some(arts), 31);
    assert.equal(state.tick, first + 3 * host.parameters.talent.intervalTicks);
    check(null);
});

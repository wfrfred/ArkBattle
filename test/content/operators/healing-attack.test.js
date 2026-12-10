// Contract: [Tracking healing](../../../docs/content/common/README.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTrackingHeal } from "../../../dist/content/operators/common/healing.js";
import * as healing from "../../../dist/core/battle/resource/hp/healing/index.js";
import * as increase from "../../../dist/core/battle/resource/hp/increase.js";
import * as targeting from "../../../dist/core/battle/targeting/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import { healFree } from "../../../dist/core/effects/protection/index.js";
import { Hooks } from "../../../dist/core/hook.js";
import { create as modifier } from "../../../dist/core/common/modifier.js";
import * as projectiles from "../../../dist/core/projectile/index.js";
import * as units from "../../../dist/core/unit/index.js";
import { setAttackContribution } from "../../../dist/core/unit/capability/offense/index.js";
import { actionCapability } from "../../helpers/actions.js";
import { attribute } from "../../helpers/attribute.js";
import { battle } from "../../helpers/battle.js";
import { effectInitial } from "../../helpers/effect.js";
import { advanceUntil, target } from "../../helpers/scenario.js";
import { spawn } from "../../helpers/unit.js";
import { damage, parameters } from "../../helpers/vitality.js";

function setup({ cancel = false } = {}) {
    const received = [];
    const outcomes = [];
    const action = createTrackingHeal({
        projectile: { id: "heal-probe", speedPerSecond: 5, lifetimeTicks: 300 },
        timing: { type: "FIXED", durationTicks: 2, triggers: [{ type: "RELEASE", offsetTicks: 1 }] },
        multiplier: 0.5,
        select: (state, source) => ({
            state,
            value: units.all(state).filter(targeting.healing(source.get(state))(state)).take(1).map(units.ref).toArray(),
        }),
        onHealed: (state, recipient) => {
            received.push([recipient, recipient.get(state).vitality.health.hp]);
            return state;
        },
    });
    const host = spawn(battle(), {
        id: "healer", hooks: Hooks.empty(), side: { value: "ALLY" },
        offense: { attack: attribute(100) }, action: actionCapability(action),
    }, [1, 1]);
    let hooks = Hooks.empty().set(healing.completed, {
        id: "observe", priority: 0,
        invoke: (state, { request, outcome }) => {
            outcomes.push([request.source, outcome.type]);
            return { state, value: undefined };
        },
    });
    if (cancel) {
        hooks = hooks.set(healing.beforeReceive, {
            id: "cancel", priority: 0,
            invoke: (state, context, pending) => ({
                state, value: increase.cancel(pending, "UNSPECIFIED", context.forbidden),
            }),
        });
    }
    const patient = target(host.state, [4, 1], { hooks, side: { value: "ALLY" } });
    const state = damage(patient.state, {
        attackHit: null, source: null, target: patient.ref, parameters: parameters(500, "TRUE"),
    }).state;
    const launched = advanceUntil(state, s => projectiles.all(s).some(p => p.definition.id === "heal-probe"), 20);

    return { state: launched, host: host.ref, patient: patient.ref, received, outcomes };
}

function boost(state, host) {
    return units.update(state, host, setAttackContribution({
        id: "boost", group: null, value: [modifier({ addition: 100 })],
    }));
}

test("bound tracking heal uses live ATK despite later healFree, and falls back only after source removal", () => {
    for (const absent of [false, true]) {
        const { state: launched, host, patient, received, outcomes } = setup();
        let state = effects.install(launched, patient, healFree, effectInitial).state;
        state = boost(state, host);
        if (absent) state = units.remove(state, host, { reason: "SCRIPT" });
        state = advanceUntil(state, s => s.events.some(e => e.type === "HEAL"), 30);
        const expected = 9500 + (absent ? 50 : 100);
        assert.equal(patient.get(state).vitality.health.hp, expected);
        assert.deepEqual(received, [[patient, expected]]);
        assert.deepEqual(outcomes, [[absent ? null : host, "APPLIED"]]);
    }
});

test("tracking-heal successor runs on a zero-amount APPLIED result but not CANCELLED", () => {
    for (const cancel of [false, true]) {
        const { state: launched, patient, received, outcomes } = setup({ cancel });
        let state = launched;
        if (!cancel) {
            // Fill the bound recipient before the projectile reaches it.
            const request = { source: null, target: patient, parameters: { power: 500, multiplier: 1 } };
            state = healing.applyHealing(request, healing.calculateHealing(state, request, null), null).state;
            outcomes.length = 0;
        }
        state = advanceUntil(state, s => s.events.some(e => e.type === "HEAL"), 30);
        assert.equal(state.events.find(e => e.type === "HEAL").amount, 0);
        assert.equal(outcomes[0][1], cancel ? "CANCELLED" : "APPLIED");
        assert.deepEqual(received, cancel ? [] : [[patient, 10000]]);
    }
});

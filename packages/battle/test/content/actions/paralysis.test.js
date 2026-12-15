// Contract: [Action](../../../../../docs/architecture/action.md), [Elemental](../../../../../docs/architecture/elemental.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle } from "../../helpers/battle.js";
import { spawn } from "../../helpers/unit.js";
import { actionCapability } from "../../helpers/actions.js";
import { elemental, vitality } from "../../helpers/attribute.js";
import { effectInitial } from "../../helpers/effect.js";
import { create } from "../../../dist/content/common/actions/attack.js";
import { Hooks } from "../../../dist/core/hook.js";
import * as units from "../../../dist/core/unit/index.js";
import * as actions from "../../../dist/core/unit/capability/action/index.js";
import * as effects from "../../../dist/core/effect/index.js";
import * as epDamage from "../../../dist/core/battle/resource/ep/damage/index.js";
import { enemyBursts } from "../../../dist/core/effects/elemental/index.js";
import {
    applyParalysis, paralysisStacks, paralysisExemptAction,
    paralysisMechanism, paralysisImmunity, paralysisRetention, palsying, isPalsying,
    palsyingImmunity,
} from "../../../dist/core/effects/abnormal/index.js";

function setup({ stacks = 1, release = 90, protection, exempt = false, burst = false, onEnd } = {}) {
    const outputs = [];
    const attack = create({
        id: "attack", normalAttack: true, hitType: null, applyWay: "MELEE",
        period: { type: "FIXED", ticks: 5 },
        timing: { type: "FIXED", durationTicks: 100, triggers: [{ type: "RELEASE", offsetTicks: release }] },
        onEnd,
        select: (state, host) => ({ state, value: [host] }),
        output(state) { outputs.push(state.tick); return state; },
    });
    const program = exempt ? paralysisExemptAction(attack) : attack;
    let { state, ref: host } = spawn(battle(), {
        id: "attacker", hooks: Hooks.empty(), action: actionCapability(program),
        vitality: vitality(100000), elemental: elemental(enemyBursts),
    }, [1, 1]);
    if (protection) state = effects.install(state, host, protection, effectInitial).state;
    if (burst) {
        state = units.update(state, host, units.setHook(actions.beforeRelease, {
            id: "neural-burst", priority: 100,
            invoke(state) {
                const result = epDamage.deal(state, {
                    source: null, target: host, attackType: "NORMAL", applyWay: "NONE",
                    nature: "DAMAGE", parameters: { type: "NEURAL", power: 1000 },
                });
                return { state: result.state, value: undefined };
            },
        }));
    } else if (stacks) {
        state = applyParalysis(state, host, stacks);
    }
    const action = actions.ref(host.get(state).action.actions.get(program));
    const started = actions.start(state, action);
    assert.ok(started.value);
    const execution = started.value;
    state = actions.advance(started.state, execution);
    return { state, host, action, execution, outputs };
}

function advance(state, execution, tick) {
    while (state.tick < tick) {
        state = effects.advance({ ...state, tick: state.tick + 1 });
        state = actions.advance(state, execution);
    }
    return state;
}

test("a first neural burst in beforeRelease rejects that attack even if tremor cannot interrupt it", () => {
    const { state, host, execution, outputs } = setup({ burst: true, release: 1, protection: palsyingImmunity });
    const current = advance(state, execution, 1);
    assert.equal(paralysisStacks(current, host), 2);
    assert.equal(isPalsying(current, host), false);
    assert.equal(execution.get(current), undefined);
    assert.deepEqual(outputs, []);
});

test("clearing tremor before half a second allows restart as soon as the original cooldown permits", () => {
    const { state, host, action, execution } = setup({ release: 1 });
    let current = advance(state, execution, 4);
    assert.equal(isPalsying(current, host), true);
    current = effects.removeMatching(current, host, effect => effect.definition === palsying, "PURIFIED");
    assert.equal(actions.canStart(current, action), false);
    assert.ok(actions.start(advance(current, execution, 5), action).value);
});

test("the two-second timer consumes the current layer before interruption can grant retention", () => {
    let layersAtEnd;
    const { state, host, execution } = setup({
        onEnd(current, source) {
            layersAtEnd = paralysisStacks(current, source);
            return effects.install(current, source, paralysisRetention(1), effectInitial).state;
        },
    });
    let current = advance(state, execution, 10);
    current = effects.removeMatching(current, host, effect => effect.definition.id === paralysisMechanism.id, "PURIFIED");
    current = applyParalysis(advance(current, execution, 20), host, 2);
    current = advance(current, execution, 59);
    assert.equal(paralysisStacks(current, host), 2);
    current = advance(current, execution, 60);
    assert.equal(layersAtEnd, 1);
    assert.equal(paralysisStacks(current, host), 1);
    assert.equal(isPalsying(current, host), true);
    assert.equal(execution.get(current), undefined);
});

test("cancelling a windup leaves only the next attack's own two-second timer", () => {
    const { state, host, action, execution } = setup();
    const cancelled = actions.cancel(advance(state, execution, 10), execution, "INTERRUPTED");
    const next = actions.start(cancelled, action);
    assert.ok(next.value);
    let current = advance(actions.advance(next.state, next.value), next.value, 69);
    assert.equal(paralysisStacks(current, host), 1);
    current = advance(current, next.value, 70);
    assert.equal(paralysisStacks(current, host), 0);
    assert.equal(next.value.get(current), undefined);
});

test("a successful early release disarms the timer even during a long follow-through", () => {
    const { state, host, execution, outputs } = setup({ release: 10 });
    let current = effects.removeMatching(state, host, effect => effect.definition.id === paralysisMechanism.id, "PURIFIED");
    current = advance(current, execution, 10);
    assert.deepEqual(outputs, [10]);
    current = advance(applyParalysis(current, host, 1), execution, 75);
    assert.ok(execution.get(current));
    assert.equal(paralysisStacks(current, host), 1);
});

test("an exempt action skips both the windup timer and release rejection", () => {
    const { state, host, execution, outputs } = setup({ exempt: true });
    const current = advance(state, execution, 90);
    assert.deepEqual(outputs, [90]);
    assert.equal(paralysisStacks(current, host), 1);
});

test("paralysis acquired mid-windup waits for release", () => {
    const { state, host, execution } = setup({ stacks: 0 });
    const acquired = applyParalysis(advance(state, execution, 10), host, 1);
    const pending = advance(acquired, execution, 89);
    assert.equal(paralysisStacks(pending, host), 1);
    assert.equal(execution.get(advance(pending, execution, 90)), undefined);
});

for (const stacks of [1, 2]) {
    test(`tremor immunity preserves the windup with ${stacks} initial paralysis stack(s)`, () => {
        const { state, host, execution, outputs } = setup({ stacks, protection: palsyingImmunity });
        const pending = advance(state, execution, 60);
        assert.equal(paralysisStacks(pending, host), stacks - 1);
        assert.ok(execution.get(pending));
        const current = advance(pending, execution, 90);
        assert.equal(paralysisStacks(current, host), 0);
        assert.deepEqual(outputs, stacks === 1 ? [90] : []);
    });
}

test("an armed timer can force a layer after PALSY immunity is acquired", () => {
    const { state, host, execution } = setup();
    let current = advance(state, execution, 10);
    current = effects.install(current, host, paralysisImmunity, effectInitial).state;
    current = advance(current, execution, 60);
    assert.equal(paralysisStacks(current, host), 0);
    assert.equal(execution.get(current), undefined);
});

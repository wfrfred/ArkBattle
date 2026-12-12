// Contract: [Action](../../../docs/architecture/action.md), [Elemental](../../../docs/architecture/elemental.md).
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
    applyParalysis, paralysisStacks, paralysisTriggered, paralysisExemptAction,
    paralysisMechanism, paralysisImmunity, paralysisRetention, palsying, palsyingStarted, isPalsying,
    palsyingImmunity, palsyingAnti,
} from "../../../dist/core/effects/abnormal/index.js";

const success = ["onRelease", "released", "output"];

function setup({ stacks = 1, release = 90, protection, exempt = false, burst = false, onEnd } = {}) {
    const releases = [], triggers = [], tremors = [];
    const attack = create({
        id: "attack", normalAttack: true, hitType: null, applyWay: "MELEE",
        period: { type: "FIXED", ticks: 5 },
        timing: { type: "FIXED", durationTicks: 100, triggers: [{ type: "RELEASE", offsetTicks: release }] },
        onEnd,
        select: (state, host) => ({ state, value: [host] }),
        onRelease(state) { releases.push("onRelease"); return state; },
        output(state) { releases.push("output"); return state; },
    });
    const program = exempt ? paralysisExemptAction(attack) : attack;
    let { state, ref: host } = spawn(battle(), {
        id: "attacker", hooks: Hooks.empty(), action: actionCapability(program),
        vitality: vitality(100000), elemental: elemental(enemyBursts),
    }, [1, 1]);
    if (protection) state = effects.install(state, host, protection, effectInitial).state;
    for (const [key, log] of [[paralysisTriggered, triggers], [palsyingStarted, tremors], [actions.released, releases]]) {
        state = units.update(state, host, units.setHook(key, {
            id: "observe", priority: 0,
            invoke(state) {
                log.push(key === actions.released ? "released" : state.tick);
                return { state, value: undefined };
            },
        }));
    }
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
    return { state, host, action, execution, releases, triggers, tremors };
}

function advance(state, execution, tick) {
    while (state.tick < tick) {
        state = effects.advance({ ...state, tick: state.tick + 1 });
        state = actions.advance(state, execution);
    }
    return state;
}

for (const protection of [null, palsyingImmunity, palsyingAnti, paralysisImmunity]) {
    test(`first neural burst in beforeRelease affects that attack with ${protection?.id ?? "no protection"}`, () => {
        const { state, host, execution, triggers, tremors, releases } = setup({ burst: true, release: 1, protection });
        assert.equal(paralysisStacks(state, host), 0);
        const current = advance(state, execution, 1);
        const immune = protection === paralysisImmunity;
        assert.equal(paralysisStacks(current, host), immune ? 0 : 2);
        assert.deepEqual(triggers, protection ? [] : [1]);
        assert.deepEqual(tremors, protection ? [] : [1]);
        assert.equal(isPalsying(current, host), !protection);
        assert.equal(execution.get(current) !== undefined, immune);
        assert.deepEqual(releases, immune ? success : []);
        assert.equal(current.events.some(event => event.type === "ACTION_RELEASED"), immune);
    });
}

test("clearing tremor before half a second allows restart as soon as the original cooldown permits", () => {
    const { state, host, action, execution } = setup({ release: 1 });
    let current = advance(state, execution, 5);
    assert.equal(action.get(current).cooldown.readyAtTick, 5);
    assert.equal(isPalsying(current, host), true);
    assert.equal(actions.canStart(current, action), false);
    current = effects.removeMatching(current, host, effect => effect.definition === palsying, "PURIFIED");
    assert.ok(actions.start(current, action).value);
});

test("a long windup checks the current paralysis at tick 60 even after removal and reapplication", () => {
    const { state, host, execution, triggers, tremors, releases } = setup();
    let current = advance(state, execution, 10);
    current = effects.removeMatching(current, host, effect => effect.definition.id === paralysisMechanism.id, "PURIFIED");
    assert.equal(paralysisStacks(current, host), 0);
    current = applyParalysis(advance(current, execution, 20), host, 2);
    current = advance(current, execution, 59);
    assert.deepEqual(triggers, []);
    current = advance(current, execution, 60);
    assert.deepEqual(triggers, [60]);
    assert.deepEqual(tremors, [60]);
    assert.equal(paralysisStacks(current, host), 1);
    assert.equal(execution.get(current), undefined);
    assert.deepEqual(releases, []);
});

test("cancelling a windup leaves only the next attack's own two-second timer", () => {
    const { state, host, action, execution, triggers } = setup();
    const cancelled = actions.cancel(advance(state, execution, 10), execution, "INTERRUPTED");
    const next = actions.start(cancelled, action);
    assert.ok(next.value);
    let current = advance(actions.advance(next.state, next.value), next.value, 69);
    assert.deepEqual(triggers, []);
    current = advance(current, next.value, 70);
    assert.deepEqual(triggers, [70]);
    assert.equal(paralysisStacks(current, host), 0);
    assert.equal(next.value.get(current), undefined);
});

test("a successful early release disarms the timer even during a long follow-through", () => {
    const { state, host, execution, triggers, releases } = setup({ release: 10 });
    let current = effects.removeMatching(state, host, effect => effect.definition.id === paralysisMechanism.id, "PURIFIED");
    current = advance(current, execution, 10);
    assert.deepEqual(releases, success);
    current = advance(applyParalysis(current, host, 1), execution, 75);
    assert.ok(execution.get(current));
    assert.deepEqual(triggers, []);
    assert.equal(paralysisStacks(current, host), 1);
});

for (const exempt of [false, true]) {
    test(`no windup timer for ${exempt ? "an exempt attack" : "paralysis acquired after start"}`, () => {
        const { state, host, execution, triggers, releases } = setup({ stacks: exempt ? 1 : 0, exempt });
        let current = exempt ? state : applyParalysis(advance(state, execution, 10), host, 1);
        current = advance(current, execution, 89);
        assert.deepEqual(triggers, []);
        current = advance(current, execution, 90);
        assert.deepEqual(triggers, exempt ? [] : [90]);
        assert.equal(paralysisStacks(current, host), exempt ? 1 : 0);
        assert.deepEqual(releases, exempt ? success : []);
    });
}

for (const stacks of [1, 2]) {
    test(`tremor immunity preserves the windup with ${stacks} initial paralysis stack(s)`, () => {
        const { state, host, execution, triggers, tremors, releases } = setup({ stacks, protection: palsyingImmunity });
        let current = advance(state, execution, 60);
        assert.deepEqual(triggers, []);
        assert.equal(paralysisStacks(current, host), stacks - 1);
        assert.ok(execution.get(current));
        assert.deepEqual(releases, []);
        current = advance(current, execution, 90);
        assert.deepEqual(triggers, []);
        assert.deepEqual(tremors, []);
        assert.equal(paralysisStacks(current, host), 0);
        assert.equal(execution.get(current) !== undefined, stacks === 1);
        assert.deepEqual(releases, stacks === 1 ? success : []);
    });
}

test("a windup interruption cannot retroactively retain its consumed layer from onEnd", () => {
    const seen = [];
    const { state, host, execution, triggers } = setup({
        stacks: 2,
        onEnd(current, source) {
            seen.push(paralysisStacks(current, source));
            return effects.install(current, source, paralysisRetention(1), effectInitial).state;
        },
    });
    const current = advance(state, execution, 60);
    assert.deepEqual(seen, [1]);
    assert.equal(paralysisStacks(current, host), 1);
    assert.deepEqual(triggers, [60]);
});

test("an armed timer can force a layer after PALSY immunity is acquired", () => {
    const { state, host, execution, triggers } = setup();
    let current = advance(state, execution, 10);
    current = effects.install(current, host, paralysisImmunity, effectInitial).state;
    current = advance(current, execution, 60);
    assert.equal(paralysisStacks(current, host), 0);
    assert.equal(execution.get(current), undefined);
    assert.deepEqual(triggers, [60]);
});

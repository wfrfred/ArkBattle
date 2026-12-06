// Contract: [Content](../../../docs/architecture/content.md).
import test from "node:test";
import assert from "node:assert/strict";
import {
    advance, enterTail, sample, schedule, validate,
} from "../../../dist/content/common/actions/timeline.js";

const trigger = (type, offsetTicks) => ({ type, offsetTicks });
const fixed = (durationTicks, triggers) => ({ type: "FIXED", durationTicks, triggers });
const scaled = (triggers, overrides = {}) => ({
    type: "SCALED", beginTicks: 10, durationTicks: 20,
    triggers, minScale: 0, maxScale: null, ...overrides,
});

test("fixed timelines allow arbitrary ordered labels and zero-duration simultaneous triggers", () => {
    const definition = fixed(0, [trigger("OPEN", 0), trigger("CLOSE", 0), trigger("OPEN", 0)]);
    validate(definition);
    const sampled = sample(definition, 7);
    assert.deepEqual(sampled, {
        definition, budgetTicks: 0, beginUntilTick: null,
        schedule: [{ type: "OPEN", atTick: 7 }, { type: "CLOSE", atTick: 7 }, { type: "OPEN", atTick: 7 }],
        finishAtTick: 7,
    });
    assert.equal(advance(sampled, 100, 7, 7), sampled);
    assert.equal(enterTail(sampled, 7, 7), sampled);

    const later = sample(fixed(8, [trigger("OPEN", 2), trigger("CLOSE", 5)]), 7);
    assert.deepEqual(later.schedule, [{ type: "OPEN", atTick: 9 }, { type: "CLOSE", atTick: 12 }]);
    assert.equal(later.finishAtTick, 15);
    assert.equal(enterTail(later, 7, 12), later);
});

test("fixed timeline validation requires safe integer duration and nonempty ordered in-range integer offsets", () => {
    for (const duration of [-1, 0.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
        assert.throws(() => validate(fixed(duration, [trigger("A", 0)])), RangeError);
    }
    for (const triggers of [
        [],
        [trigger("A", 2), trigger("B", 1)],
        [trigger("A", -1)],
        [trigger("A", 0.5)],
        [trigger("A", Number.NaN)],
        [trigger("A", Infinity)],
        [trigger("A", Number.MAX_SAFE_INTEGER + 1)],
        [trigger("A", 5)],
    ]) {
        assert.throws(() => validate(fixed(4, triggers)), RangeError);
    }
});

test("scaled timelines accept fractional timings but reject invalid numbers and offsets", () => {
    assert.doesNotThrow(() => validate(scaled([trigger("A", 0.25), trigger("B", 0.25), trigger("A", 4.5)], {
        beginTicks: 0.5, durationTicks: 4.5, minScale: 0.1, maxScale: 1.5,
    })));
    for (const overrides of [
        { beginTicks: -1 }, { beginTicks: Infinity }, { durationTicks: 0 },
        { durationTicks: Infinity }, { minScale: -1 }, { minScale: NaN },
        { maxScale: -1 }, { maxScale: Infinity },
    ]) {
        assert.throws(() => validate(scaled([trigger("A", 0)], overrides)), RangeError);
    }
    for (const triggers of [
        [], [trigger("A", 2), trigger("B", 1)],
        [trigger("A", -0.1)], [trigger("A", Number.NaN)], [trigger("A", Infinity)], [trigger("A", 21)],
    ]) {
        assert.throws(() => validate(scaled(triggers)), RangeError);
    }
});

test("the deadline caps all scheduled triggers without dropping equal fractional or capped points", () => {
    const triggers = [trigger("A", 1), trigger("B", 3), trigger("A", 3), trigger("C", 5)];
    const expected = (ticks) => triggers.map(({ type }, i) => ({ type, atTick: ticks[i] }));
    assert.deepEqual(schedule(triggers, 0.5, 10, 20), expected([10.5, 11.5, 11.5, 12.5]));
    assert.deepEqual(schedule(triggers, 2, 10, 14), expected([12, 14, 14, 14]));
    assert.deepEqual(schedule(triggers, 2, 10, 10), expected([10, 10, 10, 10]));
    assert.deepEqual(schedule(triggers, 0, 10, 20), expected([10, 10, 10, 10]));
});

test("scaled timing resamples once after the beginning and preserves its initial budget", () => {
    const definition = scaled([trigger("A", 2), trigger("B", 10), trigger("A", 18)]);
    const initial = sample(definition, 30, 0);
    assert.equal(initial.beginUntilTick, 10);
    assert.equal(initial.schedule, null);
    assert.equal(initial.budgetTicks, 30);
    assert.equal(advance(initial, 15, 0, 9), initial);
    const fast = advance(initial, 15, 0, 10);
    assert.deepEqual(fast.schedule.map(point => point.atTick), [11, 15, 19]);
    assert.equal(advance(fast, 150, 0, 15), fast);
    assert.equal(fast.finishAtTick, null);
    assert.equal(enterTail(fast, 0, 19).finishAtTick, 30);
    const slow = advance(initial, 150, 0, 10);
    assert.deepEqual(slow.schedule.map(point => point.atTick), [20, 30, 30]);
    assert.equal(enterTail(slow, 0, 30).finishAtTick, 31);
});

test("scaled timing retains clamps, round-to-even deadlines and a minimum one-tick tail", () => {
    const instant = scaled([trigger("A", 1)], { beginTicks: 0, durationTicks: 5 });
    const rounded = sample(instant, 2.5, 4);
    assert.equal(rounded.budgetTicks, 2.5);
    assert.equal(rounded.schedule[0].atTick, 4.5);
    assert.equal(enterTail(rounded, 4, 4).finishAtTick, 6);
    assert.equal(enterTail(rounded, 4, 7).finishAtTick, 8);
    assert.equal(sample({ ...instant, minScale: 2 }, 1, 0).budgetTicks, 10);
    assert.equal(sample({ ...instant, maxScale: 0.5 }, 10, 0).budgetTicks, 2.5);
    assert.equal(sample({ ...instant, minScale: 2, maxScale: 0.5 }, 1, 0).budgetTicks, 2.5);
    const clampedToZero = sample({ ...instant, beginTicks: 1, maxScale: 0 }, 10, 0);
    assert.equal(clampedToZero.beginUntilTick, 1);
    assert.equal(clampedToZero.budgetTicks, 0);
    const advanced = advance(clampedToZero, 10, 0, 1);
    assert.equal(advanced.schedule[0].atTick, 1);
    assert.equal(enterTail(advanced, 0, 1).finishAtTick, 2);
});

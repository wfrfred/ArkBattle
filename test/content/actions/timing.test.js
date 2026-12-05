// Contract: [Content](../../../docs/architecture/content.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fromFrames, schedule, validateTriggers } from "../../../dist/content/common/actions/timing.js";

const timing = JSON.parse(readFileSync(
    new URL("../../fixtures/arknights/action_timing.json", import.meta.url),
    "utf8",
));

test("authored attack timing preserves the beginning segment, unlimited scaling and fractional ticks", () => {
    assert.deepEqual(fromFrames(timing.melantha), {
        type: "ATTACK_SPEED",
        beginTicks: 15,
        durationTicks: 30,
        releaseTicks: 14,
        minScale: 0,
        maxScale: null,
    });
    assert.deepEqual(fromFrames({ ...timing.melantha, authoredSpeed: 2 }), {
        type: "ATTACK_SPEED",
        beginTicks: 7.5,
        durationTicks: 15,
        releaseTicks: 7,
        minScale: 0,
        maxScale: null,
    });
});

const release = (offsetTicks) => ({ type: "RELEASE", offsetTicks });
const output = (offsetTicks) => ({ type: "OUTPUT", offsetTicks });

test("trigger sequences allow repeated RELEASE or OUTPUT after a single RELEASE", () => {
    for (const triggers of [
        [release(0)],
        [release(0), release(0), release(4.5)],
        [release(0), output(0), output(4.5)],
    ]) {
        assert.doesNotThrow(() => validateTriggers(triggers, 4.5));
    }
    assert.doesNotThrow(() => validateTriggers([release(0)], 0));
});

test("trigger sequences require RELEASE first, a uniform tail and nondecreasing in-range offsets", () => {
    for (const triggers of [
        [],
        [output(0)],
        [release(0), release(1), output(2)],
        [release(0), output(1), release(2)],
        [release(0), { type: "UNKNOWN", offsetTicks: 1 }],
        [release(2), release(1)],
        [release(2), output(1)],
        [release(-1)],
        [release(Number.NaN)],
        [release(0), output(Infinity)],
        [release(0), release(5)],
        [release(0), output(5)],
    ]) {
        assert.throws(() => validateTriggers(triggers, 4.5), RangeError);
    }
});

test("schedules retain trigger order and fractional tick offsets for both trigger sequences", () => {
    for (const trigger of [release, output]) {
        assert.deepEqual(schedule([release(0), trigger(3), trigger(3), trigger(5)], 0.5, 10, 20), [
            { type: "RELEASE", atTick: 10 },
            { type: trigger(0).type, atTick: 11.5 },
            { type: trigger(0).type, atTick: 11.5 },
            { type: trigger(0).type, atTick: 12.5 },
        ]);
    }
});

test("the deadline caps every scheduled trigger without dropping simultaneous triggers", () => {
    const triggers = [release(1), output(2), output(3), output(4)];

    assert.deepEqual(schedule(triggers, 2, 10, 14), [
        { type: "RELEASE", atTick: 12 },
        { type: "OUTPUT", atTick: 14 },
        { type: "OUTPUT", atTick: 14 },
        { type: "OUTPUT", atTick: 14 },
    ]);
    assert.deepEqual(schedule(triggers, 2, 10, 10), [
        { type: "RELEASE", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
    ]);
    assert.deepEqual(schedule(triggers, 0, 10, 20), [
        { type: "RELEASE", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
        { type: "OUTPUT", atTick: 10 },
    ]);
});

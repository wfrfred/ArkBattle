// Contract: [Content](../../../docs/architecture/content.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fromFrames, validateTriggers, validateTiming } from "../../../dist/content/common/actions/attack.js";

const timing = JSON.parse(readFileSync(
    new URL("../../fixtures/arknights/action_timing.json", import.meta.url),
    "utf8",
));

test("authored attack timing preserves the beginning segment, unlimited scaling and fractional ticks", () => {
    assert.deepEqual(fromFrames(timing.melantha), {
        type: "SCALED",
        beginTicks: 15,
        durationTicks: 30,
        triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        minScale: 0,
        maxScale: null,
    });
    assert.deepEqual(fromFrames({ ...timing.melantha, authoredSpeed: 2 }), {
        type: "SCALED",
        beginTicks: 7.5,
        durationTicks: 15,
        triggers: [{ type: "RELEASE", offsetTicks: 7 }],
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
        assert.doesNotThrow(() => validateTriggers(triggers));
    }
    assert.doesNotThrow(() => validateTiming({ type: "FIXED", durationTicks: 0, triggers: [release(0)] }));
});

test("attack trigger sequences require RELEASE first and a uniform tail", () => {
    for (const triggers of [
        [],
        [output(0)],
        [release(0), release(1), output(2)],
        [release(0), output(1), release(2)],
        [release(0), { type: "UNKNOWN", offsetTicks: 1 }],
    ]) {
        assert.throws(() => validateTriggers(triggers), RangeError);
    }
});

test("attack timing also validates nondecreasing in-range offsets", () => {
    for (const triggers of [
        [release(2), release(1)],
        [release(2), output(1)],
        [release(-1)],
        [release(Number.NaN)],
        [release(0), output(Infinity)],
        [release(0), release(5)],
        [release(0), output(5)],
    ]) {
        assert.throws(() => validateTiming({
            type: "SCALED", durationTicks: 4.5, beginTicks: 0,
            triggers, minScale: 0, maxScale: null,
        }), RangeError);
    }
});

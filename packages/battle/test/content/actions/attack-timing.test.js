// Contract: [Action](../../../../../docs/architecture/action.md#8-普通攻击释放-hook-与移动).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fromFrames, validateTriggers } from "../../../dist/content/common/actions/attack.js";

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

test("attack trigger sequences require RELEASE first and a uniform tail", () => {
    for (const triggers of [
        [output(0)],
        [release(0), release(1), output(2)],
        [release(0), output(1), release(2)],
        [release(0), { type: "UNKNOWN", offsetTicks: 1 }],
    ]) {
        assert.throws(() => validateTriggers(triggers), RangeError);
    }
});

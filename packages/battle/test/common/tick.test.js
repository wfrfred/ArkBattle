// Contract: [effect time advancement](../../../../docs/architecture/effect.md#6-时间推进).
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPeriodicTick } from "../../dist/core/tick.js";
import * as timer from "../../dist/core/common/timer.js";

test("a periodic timer carries overshoot across rate changes one trigger at a time", () => {
    const first = timer.advance(timer.periodic(3, 1), 5.5);
    assert.equal(first.triggered, true);
    assert.equal(first.timer.remaining, -1.5);
    const second = timer.advance(first.timer, 0.5);
    assert.equal(second.triggered, true);
    assert.equal(second.timer.remaining, 1);
});

test("a periodic deadline retains its phase while skipping missed periods", () => {
    assert.equal(nextPeriodicTick(30, 30, 30), 60);
    assert.equal(nextPeriodicTick(30, 95, 30), 120);
});

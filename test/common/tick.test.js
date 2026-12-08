// Contract: [effect time advancement](../../docs/architecture/effect.md#6-时间推进).
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPeriodicTick } from "../../dist/core/tick.js";

test("a periodic deadline retains its phase while skipping missed periods", () => {
    assert.equal(nextPeriodicTick(30, 29, 30), 30);
    assert.equal(nextPeriodicTick(30, 30, 30), 60);
    assert.equal(nextPeriodicTick(30, 95, 30), 120);
});

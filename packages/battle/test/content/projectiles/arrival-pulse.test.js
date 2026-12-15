// Contract: [共享配方](../../../../../docs/content/common/README.md), [Case 17](../../../../../docs/research/cases/17-projectile-stop-and-termination.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, advance } from "../../../dist/content/common/projectiles/arrival-pulse.js";

test("arrival opens a periodic hit window whose phase survives a missed deadline", () => {
    let window = begin(5, 12);
    let progress = advance(window, 5, 3);
    assert.equal(progress.type, "PULSE");
    window = progress.window;
    assert.equal(advance(window, 7, 3).type, "WAIT");
    progress = advance(window, 12, 3);
    assert.equal(progress.type, "PULSE");
    assert.equal(advance(progress.window, 13, 3).type, "WAIT");
    progress = advance(progress.window, 14, 3);
    assert.equal(progress.type, "PULSE");
    assert.equal(advance(progress.window, 17, 3).type, "EXPIRED");
});

// Contract: [projectile](../../../../../docs/architecture/projectile.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { towards } from "../../../dist/content/common/projectiles/motion.js";

test("geometric movement checks the arrival radius after stepping without snapping", () => {
    assert.deepEqual(towards([0, 0], [1.05, 0], 1, 1, 0.1), {
        position: [1, 0],
        reached: true,
    });
    assert.deepEqual(towards([0, 0], [1.15, 0], 1, 1, 0.1), {
        position: [1, 0],
        reached: false,
    });
});

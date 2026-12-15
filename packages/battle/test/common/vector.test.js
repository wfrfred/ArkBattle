// Contract: [geometry](../../../../docs/architecture/geometry.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Vec2 } from "../../dist/core/common/vector.js";

test("limiting a displacement preserves its direction and bounds its Euclidean length", () => {
    const displacement = [6, 8];
    const limited = Vec2.clampLength(displacement, 5);
    assert.deepEqual(limited, [3, 4]);
    assert.deepEqual(Vec2.clampLength(displacement, 12), displacement);
});

test("dot products preserve signed projections and perpendicularity", () => {
    assert.equal(Vec2.dot([2, 3], [4, 5]), 23);
    assert.equal(Vec2.dot([2, 3], [-4, -5]), -23);
    assert.equal(Vec2.dot([2, 3], [3, -2]), 0);
});

// Contract: [targeting](../../../docs/architecture/targeting.md#空间与优先级).
import assert from "node:assert/strict";
import { test } from "node:test";
import { prioritize } from "../../../dist/content/common/targeting.js";

test("secondary priority swaps matching targets into the prefix before the final limit", () => {
    const ordered = ["G1", "G2", "G3", "F1", "F2"];
    assert.deepEqual(prioritize(ordered, target => target.startsWith("F")), ["F1", "F2", "G3", "G1", "G2"]);
});

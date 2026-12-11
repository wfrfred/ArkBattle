// Contract: [geometry](../../../docs/architecture/geometry.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { convexHull, bevelExpand, overlapsConvex } from "../../../dist/core/geometry/convex.js";

const circle = (radius, offset = [0, 0]) => ({ type: "CIRCLE", radius, offset });
const box = (x, y, offset = [0, 0]) => ({ type: "BOX", halfExtents: [x, y], offset });
const capsule = (radius, halfLength, axis, offset = [0, 0]) => ({
    type: "CAPSULE", radius, halfLength, axis, offset,
});

function assertBoundary(actual, expected) {
    const start = actual.findIndex(([x, y]) => x === expected[0][0] && y === expected[0][1]);
    assert.notEqual(start, -1);
    assert.deepEqual([...actual.slice(start), ...actual.slice(0, start)], expected);
}

test("convex hull omits interior, duplicate and collinear points and expands with bevel corners", () => {
    const hull = convexHull([[2, 2], [0, 0], [1, 1], [0, 2], [1, 0], [2, 0], [0, 0]]);
    assertBoundary(hull, [[0, 0], [2, 0], [2, 2], [0, 2]]);
    assertBoundary(bevelExpand(hull, 0), hull);

    const region = bevelExpand(hull, 1);
    assertBoundary(region, [[-1, 0], [0, -1], [2, -1], [3, 0], [3, 2], [2, 3], [0, 3], [-1, 2]]);
    assertBoundary([...bevelExpand([...hull].reverse(), 1)].reverse(), region);
    assert.equal(overlapsConvex(region, circle(0), [2.5, 2.5]), true);
    assert.equal(overlapsConvex(region, circle(0), [2.625, 2.625]), false);
});

test("a diagonal two-point hull expands to a finite flat-ended strip", () => {
    const hull = convexHull([[4, 3], [2, 1.5], [0, 0]]);
    assertBoundary(hull, [[0, 0], [4, 3]]);
    const region = bevelExpand(hull, 1.25);
    assertBoundary(region, [[-0.75, 1], [0.75, -1], [4.75, 2], [3.25, 4]]);

    const hit = circle(0.625, [1, 1]);
    assert.equal(overlapsConvex(region, hit, [1, 0.5]), true);
    assert.equal(overlapsConvex(region, hit, [-1, 3]), false);
    assert.equal(overlapsConvex(region, hit, [3.5, 2.375]), true);
    assert.equal(overlapsConvex(region, hit, [3.75, 2.5625]), false);
});

test("a box can cross the boundary without either shape containing opposing vertices", () => {
    const region = convexHull([[0, 0], [4, 0], [4, 1], [0, 1]]);
    const hit = box(0.5, 2, [-3, -4.5]);
    assert.equal(overlapsConvex(region, hit, [5, 5]), true);
    assert.equal(overlapsConvex(region, hit, [7.75, 5]), false);
    assert.equal(overlapsConvex(region, box(3, 2), [2, 0.5]), true);
});

test("capsule intersection includes its rounded cap and containment", () => {
    const region = convexHull([[0, 0], [4, 0], [4, 1], [0, 1]]);
    const hit = capsule(1, 1.5, "Y", [-3, -0.5]);
    assert.equal(overlapsConvex(region, hit, [5, 4]), true);
    assert.equal(overlapsConvex(region, hit, [5, 4.125]), false);
    assert.equal(overlapsConvex(region, capsule(0.125, 0.25, "X"), [2, 0.5]), true);
});

test("empty, point and segment regions preserve degenerate shape geometry", () => {
    const empty = bevelExpand(convexHull([]), 1);
    assert.deepEqual(empty, []);
    assert.equal(overlapsConvex(empty, circle(1), [2, 1]), false);

    const point = bevelExpand(convexHull([[2, 1], [2, 1]]), 1);
    assert.deepEqual(point, [[2, 1]]);
    assert.equal(overlapsConvex(point, capsule(0.5, 0, "Y"), [2.5, 1]), true);
    assert.equal(overlapsConvex(point, capsule(0.5, 0, "Y"), [2.625, 1]), false);

    const segment = bevelExpand(convexHull([[0, 0], [4, 0]]), 0);
    assertBoundary(segment, [[0, 0], [4, 0]]);
    assert.equal(overlapsConvex(segment, capsule(0, 1, "Y"), [2, 0]), true);
    assert.equal(overlapsConvex(segment, capsule(0, 1, "X"), [4.5, 0]), true);
    assert.equal(overlapsConvex(segment, capsule(0, 1, "X"), [5.25, 0]), false);
    assert.equal(overlapsConvex(segment, box(0, 1), [2, 1]), true);
    assert.equal(overlapsConvex(segment, box(0, 1), [2, 1.125]), false);
});

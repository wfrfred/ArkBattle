import { assertNonnegativeNumber, assertPositiveNumber } from "../common/assert.js";
import { Vec2 } from "../common/vector.js";
import type { WorldPosition } from "./coordinate.js";
import type { Shape } from "./shape.js";

function cross(a: Vec2, b: Vec2): number {
    return a[0] * b[1] - a[1] * b[0];
}

function turn(a: WorldPosition, b: WorldPosition, c: WorldPosition): number {
    return cross(Vec2.sub(b, a), Vec2.sub(c, a));
}

function halfHull(points: readonly WorldPosition[]): WorldPosition[] {
    const hull: WorldPosition[] = [];

    for (const point of points) {
        while (hull.length >= 2 && turn(hull.at(-2)!, hull.at(-1)!, point) <= 0) {
            hull.pop();
        }

        hull.push(point);
    }

    return hull;
}

export function convexHull(points: readonly WorldPosition[]): readonly WorldPosition[] {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const unique = sorted.filter(
        (point, index) => index === 0 || !Vec2.equal(point, sorted[index - 1]!),
    );
    if (unique.length <= 1) {
        return unique;
    }

    const lower = halfHull(unique);
    const upper = halfHull(unique.reverse());
    lower.pop();
    upper.pop();

    return [...lower, ...upper];
}

export function bevelExpand(
    boundary: readonly WorldPosition[],
    distance: number,
): readonly WorldPosition[] {
    assertNonnegativeNumber(distance, "bevel distance");

    if (boundary.length < 2 || distance === 0) {
        return boundary;
    }

    const clockwise = boundary.length >= 3 && turn(boundary[0]!, boundary[1]!, boundary[2]!) < 0;
    const result: WorldPosition[] = [];

    for (let i = 0; i < boundary.length; i++) {
        const a = boundary[i]!;
        const b = boundary[(i + 1) % boundary.length]!;
        const edge = Vec2.sub(b, a);
        const length = Vec2.length(edge);
        assertPositiveNumber(length, "bevel edge length");
        const normal = Vec2.scale([edge[1], -edge[0]], (clockwise ? -distance : distance) / length);
        result.push(Vec2.add(a, normal), Vec2.add(b, normal));
    }

    return result;
}

function boxBoundary(center: WorldPosition, halfExtents: Vec2): readonly WorldPosition[] {
    const [left, bottom] = Vec2.sub(center, halfExtents);
    const [right, top] = Vec2.add(center, halfExtents);
    if (left === right && bottom === top) {
        return [center];
    }

    if (left === right || bottom === top) {
        return [
            [left, bottom],
            [right, top],
        ];
    }

    return [
        [left, bottom],
        [right, bottom],
        [right, top],
        [left, top],
    ];
}

function shapeCore(shape: Shape, position: WorldPosition): readonly WorldPosition[] {
    const center = Vec2.add(position, shape.offset);

    switch (shape.type) {
        case "CIRCLE":
            return [center];

        case "BOX":
            return boxBoundary(center, shape.halfExtents);

        case "CAPSULE":
            return boxBoundary(
                center,
                shape.axis === "X" ? [shape.halfLength, 0] : [0, shape.halfLength],
            );
    }
}

function* edges(
    boundary: readonly WorldPosition[],
): Iterable<readonly [WorldPosition, WorldPosition]> {
    const count = boundary.length === 2 ? 1 : boundary.length;

    for (let i = 0; i < count; i++) {
        yield [boundary[i]!, boundary[(i + 1) % boundary.length]!];
    }
}

function polygonContains(boundary: readonly WorldPosition[], point: WorldPosition): boolean {
    if (boundary.length < 3) {
        return false;
    }

    let positive = false;
    let negative = false;

    for (const [a, b] of edges(boundary)) {
        const side = turn(a, b, point);
        positive ||= side > 0;
        negative ||= side < 0;

        if (positive && negative) {
            return false;
        }
    }

    return true;
}

function oppositeSigns(a: number, b: number): boolean {
    return (a < 0 && b > 0) || (a > 0 && b < 0);
}

function segmentsCross(
    a: WorldPosition,
    b: WorldPosition,
    c: WorldPosition,
    d: WorldPosition,
): boolean {
    return (
        oppositeSigns(turn(a, b, c), turn(a, b, d)) && oppositeSigns(turn(c, d, a), turn(c, d, b))
    );
}

function pointNearSegment(
    point: WorldPosition,
    a: WorldPosition,
    b: WorldPosition,
    distance: number,
): boolean {
    const edge = Vec2.sub(b, a);
    const relative = Vec2.sub(point, a);
    const projection = Vec2.dot(edge, relative);
    if (projection <= 0) {
        return Vec2.length(relative) <= distance;
    }

    if (projection >= Vec2.dot(edge, edge)) {
        return Vec2.length(Vec2.sub(point, b)) <= distance;
    }

    return Math.abs(cross(edge, relative)) <= distance * Vec2.length(edge);
}

export function overlapsConvex(
    boundary: readonly WorldPosition[],
    shape: Shape,
    position: WorldPosition,
): boolean {
    if (boundary.length === 0) {
        return false;
    }

    const core = shapeCore(shape, position);
    const radius = shape.type === "BOX" ? 0 : shape.radius;
    if (polygonContains(boundary, core[0]!) || polygonContains(core, boundary[0]!)) {
        return true;
    }

    // Without containment or a proper crossing, the closest points include an edge endpoint.
    for (const [a, b] of edges(boundary)) {
        for (const [c, d] of edges(core)) {
            if (
                segmentsCross(a, b, c, d) ||
                pointNearSegment(a, c, d, radius) ||
                pointNearSegment(b, c, d, radius) ||
                pointNearSegment(c, a, b, radius) ||
                pointNearSegment(d, a, b, radius)
            ) {
                return true;
            }
        }
    }

    return false;
}

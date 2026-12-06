import { Vec2 } from "../../../core/common/vector.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";

export function towards(
    position: WorldPosition,
    target: WorldPosition,
    speedPerTick: number,
    deltaTicks: number,
    reachRadius: number,
): { readonly position: WorldPosition; readonly reached: boolean } {
    const distance = speedPerTick * deltaTicks;
    if (Vec2.distanceSquared(position, target) <= distance * distance) {
        return { position: target, reached: true };
    }

    const next = Vec2.add(position, Vec2.clampLength(Vec2.sub(target, position), distance));

    return { position: next, reached: Vec2.distanceSquared(next, target) <= reachRadius ** 2 };
}

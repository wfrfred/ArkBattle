import { Vec2 } from "../../../core/common/vector.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import type { Projectile } from "../../../core/projectile/index.js";

export interface GroundArea {
    readonly startsAtTick: number;
    readonly origins: readonly WorldPosition[];
}

function isGroundArea(value: unknown): value is GroundArea {
    return (
        typeof value === "object" &&
        value !== null &&
        "startsAtTick" in value &&
        Number.isSafeInteger(value.startsAtTick) &&
        "origins" in value &&
        Array.isArray(value.origins) &&
        value.origins.every((point) => Vec2.is(point))
    );
}

export function groundAreaOf(self: Projectile): GroundArea | null {
    const { state } = self;

    return "groundArea" in state && isGroundArea(state.groundArea) ? state.groundArea : null;
}

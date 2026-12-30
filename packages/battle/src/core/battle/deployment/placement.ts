import { Tile } from "../../geometry/coordinate.js";
import type { Initial } from "../../unit/capability/occupancy/capability.js";

export function placementInput(destination: Initial) {
    return {
        position: Tile.center(destination.tile),
        initial: {
            facing: { direction: destination.direction === "LEFT" ? "LEFT" : "RIGHT" },
            occupancy: destination,
        },
    } as const;
}

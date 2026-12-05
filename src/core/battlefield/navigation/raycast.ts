import type { TilePosition } from "../../geometry/coordinate.js";
import { Direction } from "../../geometry/direction.js";
import type { Node } from "./field.js";
import { HIGH_COST_THRESHOLD, type Map } from "./map.js";

export function canSmooth(
    map: Map,
    nodes: readonly (Node | null)[],
    from: TilePosition,
    to: TilePosition,
): boolean {
    const steep = Math.abs(to[1] - from[1]) > Math.abs(to[0] - from[0]);
    let [x0, y0]: TilePosition = steep ? [from[1], from[0]] : from;
    let [x1, y1]: TilePosition = steep ? [to[1], to[0]] : to;
    const reversed = x0 > x1;
    if (reversed) {
        [x0, x1] = [x1, x0];
        [y0, y1] = [y1, y0];
    }

    const dx = x1 - x0;
    const dy = Math.abs(y1 - y0);
    const step = y0 < y1 ? 1 : -1;
    let major: Direction = steep ? "UP" : "RIGHT";
    let minor: Direction;

    if (steep) {
        minor = step > 0 ? "RIGHT" : "LEFT";
    } else {
        minor = step > 0 ? "UP" : "DOWN";
    }

    if (reversed) {
        major = Direction.opposite(major);
        minor = Direction.opposite(minor);
    }

    const tileAt = (x: number, y: number): TilePosition => (steep ? [y, x] : [x, y]);

    const clear = (position: TilePosition): boolean => {
        const cell = map.get(position);

        return (
            cell !== undefined &&
            nodes[position[1] * map.columns + position[0]] !== null &&
            cell.passable &&
            cell.cost < HIGH_COST_THRESHOLD
        );
    };

    const allows = (position: TilePosition, direction: Direction): boolean =>
        map.get(position)?.departures[direction] === true;

    if (dy <= 1) {
        for (let row = Math.min(from[1], to[1]); row <= Math.max(from[1], to[1]); row++) {
            for (let col = Math.min(from[0], to[0]); col <= Math.max(from[0], to[0]); col++) {
                if (!clear([col, row])) {
                    return false;
                }
            }
        }
    }

    let error = -dx;
    let y = y0;

    for (let x = x0; x <= x1; x++) {
        if (!clear(tileAt(x, y)) || !allows(tileAt(x, y), major)) {
            return false;
        }

        error += 2 * dy;

        if (x < x1 && error >= 0) {
            if (!clear(tileAt(x, y + step)) || !clear(tileAt(x + 1, y))) {
                return false;
            }

            if (reversed) {
                if (
                    !allows(tileAt(x + 1, y + step), minor) ||
                    !allows(tileAt(x, y + step), minor) ||
                    !allows(tileAt(x + 1, y), major)
                ) {
                    return false;
                }
            } else if (
                !allows(tileAt(x, y), minor) ||
                !allows(tileAt(x + 1, y), minor) ||
                !allows(tileAt(x, y + step), major)
            ) {
                return false;
            }

            y += step;
            error -= 2 * dx;
        }
    }

    return true;
}

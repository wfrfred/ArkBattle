import type { State } from "../../../../../core/battle/index.js";
import { get } from "../../../../../core/battlefield/map/map.js";
import { includesMode } from "../../../../../core/battlefield/map/navigation.js";
import { at } from "../../../../../core/battlefield/occupancy.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Tile, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { DIRECTIONS, Direction } from "../../../../../core/geometry/direction.js";
import { resolveRangeTiles } from "../../../../../core/unit/capability/range/index.js";
import { hole } from "../../../../terrain/definition.js";
import type { Operator } from "../../../common/unit.js";
import { belongsTo } from "./summons/unit.js";

export interface Cell {
    readonly tile: TilePosition;
    readonly layers: number;
}

export type Snow = ReadonlyMap<string, Cell>;

export function eligible(battle: State, source: Operator, tile: TilePosition) {
    const ground = get(battle.battlefield.map, tile);
    const occupant = at(battle.battlefield, tile)?.occupant?.get(battle);

    return (
        ground?.state.elevation === "LOWLAND" &&
        includesMode(ground.state.passability, "WALK") &&
        ground.definition.terrain.definition.id !== hole.id &&
        !(occupant && belongsTo(occupant, ref(source)))
    );
}

export function region(battle: State, source: Operator) {
    return resolveRangeTiles(source)
        .map((offset) =>
            Vec2.add(
                source.occupancy.tile,
                Tile.rotate(offset, source.occupancy.direction ?? "RIGHT"),
            ),
        )
        .filter((tile) => eligible(battle, source, tile));
}

export function fall(cells: Snow, area: readonly TilePosition[], max: number) {
    const next = new Map(cells);

    for (const tile of area) {
        const key = tile.toString();
        const layers = Math.min(max, (cells.get(key)?.layers ?? 0) + 1);
        next.set(key, { tile, layers });
    }

    return next;
}

export function forward(battle: State, source: Operator, cells: Snow, front: ReadonlySet<string>) {
    const next = new Map(cells);
    const edge = new Set<string>();
    const offset = Direction.vector(source.occupancy.direction ?? "RIGHT");

    for (const key of front) {
        const origin = cells.get(key);
        if (!origin) {
            continue;
        }

        const tile = Vec2.add(origin.tile, offset);
        if (!eligible(battle, source, tile)) {
            continue;
        }

        const dest = tile.toString();
        edge.add(dest);
        next.set(dest, { tile, layers: Math.max(origin.layers, cells.get(dest)?.layers ?? 0) });
    }

    return { cells: next, front: edge };
}

export function spread(
    battle: State,
    source: Operator,
    cells: Snow,
    area: readonly TilePosition[],
    max: number,
    limit: number,
) {
    const permanent = new Set(area.map((tile) => tile.toString()));
    const candidates = new Map<string, Cell>();
    let remaining = limit;

    for (const [key, cell] of cells) {
        if (!permanent.has(key)) {
            remaining--;
        }
        if (cell.layers < max) {
            continue;
        }
        for (const direction of DIRECTIONS) {
            const tile = Vec2.add(cell.tile, Direction.vector(direction));
            if (!eligible(battle, source, tile)) {
                continue;
            }

            const dest = tile.toString();
            candidates.set(dest, { tile, layers: (candidates.get(dest)?.layers ?? 0) + 1 });
        }
    }

    const [x, y] = source.occupancy.tile;
    const distance = ([col, row]: TilePosition) => Math.abs(col - x) + Math.abs(row - y);
    const sorted = [...candidates.values()].sort(
        ({ tile: a }, { tile: b }) => distance(a) - distance(b) || a[1] - b[1] || a[0] - b[0],
    );
    const next = new Map(cells);

    for (const { tile, layers } of sorted) {
        const key = tile.toString();
        if (!permanent.has(key) && !cells.has(key)) {
            if (remaining <= 0) {
                continue;
            }

            remaining--;
        }

        next.set(key, { tile, layers: Math.min(max, (cells.get(key)?.layers ?? 0) + layers) });
    }

    return next;
}

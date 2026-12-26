import { Vec2 } from "arkbattle/core/common/vector.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import { previewBench, refill } from "../chess/pending.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { acceptsPlacement, deploymentUsed, slotOf } from "./board.js";
import {
    sameEntry,
    type FormationEntry,
    type FormationState,
    type Placement,
    type PlacementId,
} from "./formation.js";
import { resolveSummons, type MovePreview } from "./summons.js";

export interface FormationMove {
    readonly from:
        | { readonly bench: number; readonly entry: FormationEntry }
        | { readonly placement: PlacementId };
    readonly to:
        | { readonly bench: number }
        | { readonly tile: TilePosition; readonly direction?: Direction };
}

function reorder(formation: FormationState, from: number, to: number): FormationState | null {
    if (from === to) {
        return null;
    }
    const bench = formation.bench.slice();
    [bench[from], bench[to]] = [bench[to]!, bench[from]!];
    return { ...formation, bench };
}

function deploy(
    formation: FormationState,
    index: number,
    tile: TilePosition,
    direction: Direction,
    displaced: Placement | undefined,
): FormationState | null {
    const bench = formation.bench.slice();
    const entry = bench[index]!;
    if (displaced && (!bench.includes(null) || sameEntry(entry, displaced.entry))) {
        return null;
    }
    if (entry.type === "OPERATOR") {
        bench[index] = null;
    }
    if (displaced && !bench.some((item) => item && sameEntry(item, displaced.entry))) {
        bench[index] = displaced.entry;
    }
    const placement: Placement = {
        id: formation.nextPlacementId as PlacementId,
        entry,
        tile: [...tile],
        direction,
    };
    const placements = formation.placements.filter((item) => item !== displaced);
    placements.push(placement);
    return { ...formation, bench, placements, nextPlacementId: placement.id + 1 };
}

function withdraw(state: PlayerState, source: Placement, index: number): FormationState | null {
    const { formation } = state;
    const bench = formation.bench.slice();
    if (!bench.includes(null)) {
        return null;
    }
    const target = bench[index];
    if (target && !sameEntry(target, source.entry)) {
        if (slotOf(state, target) !== slotOf(state, source.entry)) {
            return null;
        }
        return deploy(formation, index, source.tile, "RIGHT", source);
    }
    if (!bench.some((item) => item && sameEntry(item, source.entry))) {
        bench[index] = source.entry;
    }
    return {
        ...formation,
        bench,
        placements: formation.placements.filter((item) => item !== source),
    };
}

function candidate(state: PlayerState, { from, to }: FormationMove): FormationState | null {
    const { formation } = state;
    const { bench, placements } = formation;
    const source =
        "bench" in from ? undefined : placements.find((item) => item.id === from.placement);
    const entry = "bench" in from ? bench[from.bench] : source?.entry;
    if (
        !entry ||
        ("bench" in from && (!Number.isSafeInteger(from.bench) || !sameEntry(entry, from.entry)))
    ) {
        return null;
    }
    if ("bench" in to) {
        if (!Number.isSafeInteger(to.bench) || bench[to.bench] === undefined) {
            return null;
        }
        return "bench" in from
            ? reorder(formation, from.bench, to.bench)
            : withdraw(state, source!, to.bench);
    }

    const { tile, direction = source?.direction ?? "RIGHT" } = to;
    if (!Tile.is(tile) || !Direction.is(direction)) {
        return null;
    }
    const slot = slotOf(state, entry);
    const target = placements.find(
        (item) => Vec2.equal(item.tile, tile) && slotOf(state, item.entry) === slot,
    );
    if ("bench" in from) {
        return deploy(formation, from.bench, tile, direction, target);
    }
    if (!source || (target === source && direction === source.direction)) {
        return null;
    }
    if (target && target !== source && !bench.includes(null)) {
        return null;
    }
    return {
        ...formation,
        placements: placements.map((item) => {
            if (item === source) {
                return { ...source, tile: [...tile], direction };
            }
            return item === target ? { ...item, tile: source.tile } : item;
        }),
    };
}

function planMove(
    match: MatchState,
    player: PlayerIndex,
    request: FormationMove,
): MovePreview | null {
    const state = editablePlayer(match, player);
    if (!state) {
        return null;
    }
    const next = candidate(state, request);
    if (!next) {
        return null;
    }
    for (const placement of next.placements) {
        const { entry } = placement;
        if (
            entry.type === "OPERATOR" &&
            (!state.inventory.chess.has(entry.chess) ||
                !acceptsPlacement(match, player, placement, null))
        ) {
            return null;
        }
    }
    const preview = resolveSummons(match, player, next);
    // Only stationary dependents can be recalled as a consequence of moving their owner.
    if (preview.recalled.some((item) => !state.formation.placements.includes(item))) {
        return null;
    }
    if (deploymentUsed(state, preview.formation.placements) > next.deploymentLimit) {
        return null;
    }
    return preview;
}

export function previewMove(
    match: MatchState,
    player: PlayerIndex,
    request: FormationMove,
): MovePreview | null {
    const preview = planMove(match, player, request);
    if (!preview || !preview.formation.bench.includes(null)) {
        return preview;
    }
    const next = updatePlayer(match, player, (state) => ({
        ...state,
        formation: preview.formation,
    }));
    return { ...preview, formation: previewBench(next, player) };
}

export function move(match: MatchState, player: PlayerIndex, request: FormationMove): MatchState {
    const preview = planMove(match, player, request);
    if (!preview) {
        return match;
    }
    const next = updatePlayer(match, player, (state) => ({
        ...state,
        formation: preview.formation,
    }));
    return refill(next, player);
}

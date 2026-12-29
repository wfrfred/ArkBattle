import { replaceIn } from "arkbattle/core/common/object.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import { updateBoardGarrisons } from "../garrison.js";
import type { MatchState } from "../match.js";
import { refill } from "../overflow.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import { sameUnit, type Placement, type PlacementId, type State } from "./board.js";
import { placeOnField } from "./operations.js";
import { acceptsFormation } from "./placement.js";
import { placementAt, placementDefinition } from "./query.js";
import { resolveSummons } from "./summon.js";

export type MoveSource =
    | { readonly type: "BENCH"; readonly index: number }
    | { readonly type: "FIELD"; readonly placement: PlacementId };

export type MoveDestination =
    | { readonly type: "BENCH"; readonly index: number }
    | { readonly type: "FIELD"; readonly tile: TilePosition; readonly direction: Direction };

export interface Move {
    readonly from: MoveSource;
    readonly to: MoveDestination;
}

export interface MovePreview {
    readonly bench: State["bench"];
    readonly placements: readonly (Omit<Placement, "id"> & { readonly id: PlacementId | null })[];
    readonly recalled: readonly Placement[];
}

interface Candidate {
    readonly board: State;
    readonly required: readonly PlacementId[];
}

function reorder(board: State, from: number, to: number): Candidate | null {
    if (from === to) {
        return null;
    }

    const bench = board.bench.slice();
    [bench[from], bench[to]] = [bench[to]!, bench[from]!];

    return { board: { ...board, bench }, required: [] };
}

function deploy(
    board: State,
    index: number,
    destination: Pick<Placement, "tile" | "direction">,
): Candidate | null {
    const unit = board.bench[index]!;
    const displaced = placementAt(board, destination.tile, placementDefinition(board, unit).slot);
    const bench = board.bench.slice();
    if (displaced && (!bench.includes(null) || sameUnit(unit, displaced.unit))) {
        return null;
    }
    if (unit.type === "OPERATOR") {
        bench[index] = null;
    }
    if (displaced && !bench.some((item) => item && sameUnit(item, displaced.unit))) {
        bench[index] = displaced.unit;
    }

    const placements = displaced
        ? board.placements.filter((item) => item.id !== displaced.id)
        : board.placements;
    const next = placeOnField({ ...board, bench, placements }, unit, destination);

    return { board: next.board, required: [next.placement.id] };
}

function withdraw(board: State, source: Placement, index: number): Candidate | null {
    const target = board.bench[index];
    if (!board.bench.includes(null) || (target && !sameUnit(target, source.unit))) {
        return null;
    }

    const bench = board.bench.slice();
    if (!bench.some((item) => item && sameUnit(item, source.unit))) {
        bench[index] = source.unit;
    }

    const placements = board.placements.filter((item) => item.id !== source.id);

    return { board: { ...board, bench, placements }, required: [] };
}

function candidate(board: State, { from, to }: Move): Candidate | null {
    const { bench, placements } = board;
    if (to.type === "BENCH") {
        if (!Number.isSafeInteger(to.index) || bench[to.index] === undefined) {
            return null;
        }
    } else if (!Tile.is(to.tile) || !Direction.is(to.direction)) {
        return null;
    }

    if (from.type === "BENCH") {
        if (!Number.isSafeInteger(from.index) || !bench[from.index]) {
            return null;
        }

        return to.type === "BENCH"
            ? reorder(board, from.index, to.index)
            : deploy(board, from.index, to);
    }

    const source = placements.find((item) => item.id === from.placement);
    if (!source) {
        return null;
    }
    if (to.type === "BENCH") {
        return withdraw(board, source, to.index);
    }

    const { tile, direction } = to;
    const target = placementAt(board, tile, placementDefinition(board, source.unit).slot);
    if (target?.id === source.id && direction === source.direction) {
        return null;
    }

    const swap = target && target.id !== source.id;
    if (swap && !bench.includes(null)) {
        return null;
    }

    const moved = placements.map((item): Placement => {
        if (item.id === source.id) {
            return { ...source, tile: [...tile], direction };
        }

        return item.id === target?.id ? { ...item, tile: source.tile } : item;
    });

    return {
        board: { ...board, placements: moved },
        required: swap ? [source.id, target.id] : [source.id],
    };
}

function planMove(match: MatchState, player: Ref<PlayerState>, request: Move) {
    const next = candidate(player.get(match)!.board, request);
    if (!next) {
        return null;
    }

    const plan = resolveSummons(match, player, next.board);
    if (
        plan.recalled.some(({ id }) => next.required.includes(id)) ||
        !acceptsFormation(match, player, plan.board)
    ) {
        return null;
    }

    return plan;
}

export function previewMove(
    match: MatchState,
    player: Ref<PlayerState>,
    request: Move,
): MovePreview | null {
    const plan = planMove(match, player, request);
    if (!plan) {
        return null;
    }

    const { bench, placements } = plan.board;
    const { nextPlacementId } = player.get(match)!.board;

    return {
        bench,
        placements: placements.map((placement) =>
            placement.id === nextPlacementId ? { ...placement, id: null } : placement,
        ),
        recalled: plan.recalled,
    };
}

export function move(match: MatchState, player: Ref<PlayerState>, request: Move): MatchState {
    const plan = planMove(match, player, request);
    if (!plan) {
        return match;
    }

    const self = player.get(match)!;
    const updated = updateBoardGarrisons(self, { ...self, board: plan.board });
    const next = replaceIn(match, ["players", player.index], updated);

    return refill(next, player);
}

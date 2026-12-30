import { replaceIn } from "arkbattle/core/common/object.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import type { Initial as Destination } from "arkbattle/core/unit/capability/occupancy/index.js";
import type { Id as UnitId } from "arkbattle/core/unit/index.js";
import { updateBoardGarrisons } from "../garrison.js";
import type { MatchState } from "../match.js";
import { refill } from "../overflow.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import { sameUnit, type FormationUnit, type Placement, type State } from "./board.js";
import { moveOnField, placeOnField, removeFromField } from "./operations.js";
import { acceptsPlacement } from "./placement.js";
import {
    getTile,
    getUnit,
    occupiedBy,
    placementDefinition,
    remainingDeployments,
    snapshotPlacement,
} from "./query.js";
import { resolveSummons } from "./summon.js";

export type MoveSource =
    | { readonly type: "BENCH"; readonly index: number }
    | { readonly type: "FIELD"; readonly placement: UnitId };

export type MoveDestination =
    { readonly type: "BENCH"; readonly index: number } | ({ readonly type: "FIELD" } & Destination);

export interface Move {
    readonly from: MoveSource;
    readonly to: MoveDestination;
}

export interface MovePreview {
    readonly bench: State["bench"];
    readonly placements: readonly (Destination & {
        readonly id: UnitId | null;
        readonly unit: FormationUnit;
    })[];
    readonly recalled: readonly Placement[];
}

interface Candidate {
    readonly board: State;
    readonly required: readonly Placement[];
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
    destination: Destination,
    displaced: Placement | undefined,
): Candidate | null {
    const unit = board.bench[index]!;
    const bench = board.bench.slice();
    if (displaced && (!bench.includes(null) || sameUnit(unit, displaced.unit))) {
        return null;
    }
    if (unit.type === "OPERATOR") {
        bench[index] = null;
    }
    if (displaced) {
        board = removeFromField(board, [displaced]);

        if (!bench.some((item) => item && sameUnit(item, displaced.unit))) {
            bench[index] = displaced.unit;
        }
    }

    const next = placeOnField({ ...board, bench }, unit, destination);

    return { board: next.board, required: [next.placement] };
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

    return { board: { ...removeFromField(board, [source]), bench }, required: [] };
}

function candidate(board: State, { from, to }: Move): Candidate | null {
    const { bench, placements } = board;
    if (from.type === "BENCH" && (!Number.isSafeInteger(from.index) || !bench[from.index])) {
        return null;
    }

    const source =
        from.type === "BENCH"
            ? from.index
            : placements.find((item) => item.ref.id === from.placement);
    if (source === undefined) {
        return null;
    }

    if (to.type === "BENCH") {
        if (!Number.isSafeInteger(to.index) || bench[to.index] === undefined) {
            return null;
        }

        return typeof source === "number"
            ? reorder(board, source, to.index)
            : withdraw(board, source, to.index);
    }

    const slot =
        typeof source === "number"
            ? placementDefinition(board, bench[source]!).slot
            : getUnit(board, source).definition.occupancy.slot;
    const ref = occupiedBy(board, to.tile, slot);
    const target = ref ? placements.find((item) => item.ref === ref) : undefined;
    if (ref && !target) {
        // 预置单位占据的格位不能通过整备换位腾出。
        return null;
    }

    if (typeof source === "number") {
        return deploy(board, source, to, target);
    }

    const current = getUnit(board, source);
    if (target === source && to.direction === current.occupancy.direction) {
        return null;
    }

    const displaced = target === source ? undefined : target;
    if (displaced && !bench.includes(null)) {
        return null;
    }

    return {
        board: moveOnField(board, current, to, displaced && getUnit(board, displaced)),
        required: displaced ? [source, displaced] : [source],
    };
}

function planMove(match: MatchState, player: Ref<PlayerState>, request: Move) {
    const { to } = request;
    if (
        to.type === "FIELD" &&
        (!getTile(match, player, to.tile) || (to.direction !== null && !Direction.is(to.direction)))
    ) {
        return null;
    }

    const next = candidate(player.get(match)!.board, request);
    if (!next) {
        return null;
    }

    const plan = resolveSummons(next.board);

    for (const placement of next.required) {
        if (plan.recalled.includes(placement)) {
            return null;
        }
        if (placement.unit.type === "OPERATOR" && !acceptsPlacement(plan.board, placement, null)) {
            return null;
        }
    }

    return remainingDeployments(plan.board) < 0 ? null : plan;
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
    const { battlefield } = player.get(match)!.board;

    return {
        bench,
        placements: placements.map((placement) => {
            const snapshot = snapshotPlacement(plan.board, placement);

            return battlefield.units.has(placement.ref) ? snapshot : { ...snapshot, id: null };
        }),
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

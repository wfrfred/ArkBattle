import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import { refill } from "../chess/pending.js";
import { updateBoardGarrisons } from "../garrison.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { acceptsFormation, slotOf } from "./board.js";
import {
    sameEntry,
    type FormationEntry,
    type FormationState,
    type Placement,
    type PlacementId,
} from "./formation.js";
import { resolveSummons } from "./summons.js";

export interface BenchDestination {
    readonly bench: number;
    readonly replacement: { readonly entry: FormationEntry; readonly direction: Direction } | null;
}

export interface FormationMove {
    readonly from:
        | { readonly bench: number; readonly entry: FormationEntry }
        | { readonly placement: PlacementId };
    readonly to: BenchDestination | { readonly tile: TilePosition; readonly direction: Direction };
}

export interface MovePreview {
    readonly formation: Pick<FormationState, "bench" | "deploymentLimit"> & {
        readonly placements: readonly (Omit<Placement, "id"> & {
            readonly id: PlacementId | null;
        })[];
    };
    readonly recalled: readonly Placement[];
}

interface Candidate {
    readonly formation: FormationState;
    readonly required: readonly PlacementId[];
}

function reorder(formation: FormationState, from: number, to: number): Candidate | null {
    if (from === to) {
        return null;
    }

    const bench = formation.bench.slice();
    [bench[from], bench[to]] = [bench[to]!, bench[from]!];

    return { formation: { ...formation, bench }, required: [] };
}

function deploy(
    formation: FormationState,
    index: number,
    tile: TilePosition,
    direction: Direction,
    displaced: Placement | undefined,
): Candidate | null {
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
    const placements = formation.placements.filter((item) => item.id !== displaced?.id);
    placements.push(placement);

    return {
        formation: { ...formation, bench, placements, nextPlacementId: placement.id + 1 },
        required: [placement.id],
    };
}

function withdraw(
    state: PlayerState,
    source: Placement,
    { bench: index, replacement }: BenchDestination,
): Candidate | null {
    const { formation } = state;
    const bench = formation.bench.slice();
    if (!bench.includes(null)) {
        return null;
    }

    const target = bench[index];
    if (replacement !== null) {
        if (
            !target ||
            !sameEntry(target, replacement.entry) ||
            slotOf(state, target) !== slotOf(state, source.entry) ||
            !Direction.is(replacement.direction)
        ) {
            return null;
        }

        return deploy(formation, index, source.tile, replacement.direction, source);
    }
    if (target && !sameEntry(target, source.entry)) {
        return null;
    }
    if (!bench.some((item) => item && sameEntry(item, source.entry))) {
        bench[index] = source.entry;
    }

    const placements = formation.placements.filter((item) => item.id !== source.id);

    return { formation: { ...formation, bench, placements }, required: [] };
}

function candidate(state: PlayerState, { from, to }: FormationMove): Candidate | null {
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

        if ("bench" in from) {
            return to.replacement === null ? reorder(formation, from.bench, to.bench) : null;
        }

        return source ? withdraw(state, source, to) : null;
    }

    const { tile, direction } = to;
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
    if (!source || (target?.id === source.id && direction === source.direction)) {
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
        formation: { ...formation, placements: moved },
        required: swap ? [source.id, target.id] : [source.id],
    };
}

function planMove(match: MatchState, player: Ref<PlayerState>, request: FormationMove) {
    const state = editablePlayer(match, player);
    if (!state) {
        return null;
    }

    const next = candidate(state, request);
    if (!next) {
        return null;
    }

    const plan = resolveSummons(match, player, next.formation);
    if (
        plan.recalled.some(({ id }) => next.required.includes(id)) ||
        !acceptsFormation(match, player, plan.formation)
    ) {
        return null;
    }

    return plan;
}

export function previewMove(
    match: MatchState,
    player: Ref<PlayerState>,
    request: FormationMove,
): MovePreview | null {
    const plan = planMove(match, player, request);
    if (!plan) {
        return null;
    }

    const { bench, placements, deploymentLimit } = plan.formation;
    const { nextPlacementId } = player.get(match)!.formation;

    return {
        formation: {
            bench,
            deploymentLimit,
            placements: placements.map((placement) =>
                placement.id === nextPlacementId ? { ...placement, id: null } : placement,
            ),
        },
        recalled: plan.recalled,
    };
}

export function move(
    match: MatchState,
    player: Ref<PlayerState>,
    request: FormationMove,
): MatchState {
    const plan = planMove(match, player, request);
    if (!plan) {
        return match;
    }

    const self = player.get(match)!;
    const updated = updateBoardGarrisons(self, { ...self, formation: plan.formation });
    const next = replaceIn(match, ["players", player.index], updated);

    return refill(next, player);
}

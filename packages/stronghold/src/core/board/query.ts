import type { InitialCard } from "arkbattle/core/battle/index.js";
import { get } from "arkbattle/core/battlefield/map/map.js";
import { at } from "arkbattle/core/battlefield/occupancy.js";
import type { State as TileState } from "arkbattle/core/battlefield/map/tile.js";
import type { Query } from "arkbattle/core/common/query.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { hasDeployable, type Deployable } from "arkbattle/core/unit/capability/deployable/index.js";
import type { Id as UnitId, Unit } from "arkbattle/core/unit/index.js";
import type { Initial, Slot } from "arkbattle/core/unit/capability/occupancy/index.js";
import type { Chess, ChessId } from "../chess/chess.js";
import type { Equipment, EquipmentId } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import type { FormationUnit, Placement, State } from "./board.js";

export type ChessLocation =
    | { readonly type: "FIELD"; readonly placement: Placement }
    | { readonly type: "BENCH"; readonly index: number }
    | { readonly type: "OVERFLOW" };

export type EquipmentLocation =
    | { readonly type: "BACKPACK"; readonly index: number }
    | { readonly type: "EQUIPPED"; readonly chess: Ref<Chess>; readonly slot: number }
    | { readonly type: "OVERFLOW" };

export function findChess(board: State, id: ChessId): Chess | undefined {
    return board.chess.values().find((item) => item.ref.id === id);
}

export function findEquipment(board: State, id: EquipmentId): Equipment | undefined {
    return board.equipment.values().find((item) => item.ref.id === id);
}

export function locateChess(board: State, chess: Ref<Chess>): ChessLocation | undefined {
    if (!board.chess.get(chess)) {
        return undefined;
    }

    const placement = board.placements.find(
        ({ unit }) => unit.type === "OPERATOR" && unit.chess === chess,
    );
    if (placement) {
        return { type: "FIELD", placement };
    }

    const index = board.bench.findIndex(
        (unit) => unit?.type === "OPERATOR" && unit.chess === chess,
    );

    return index < 0 ? { type: "OVERFLOW" } : { type: "BENCH", index };
}

export function findPlacedChess(
    board: State,
    id: ChessId,
):
    | { readonly chess: Chess; readonly location: Exclude<ChessLocation, { type: "OVERFLOW" }> }
    | undefined {
    const chess = findChess(board, id);
    if (!chess) {
        return undefined;
    }

    const location = locateChess(board, chess.ref);

    return location && location.type !== "OVERFLOW" ? { chess, location } : undefined;
}

export function locateEquipment(board: State, item: Ref<Equipment>): EquipmentLocation | undefined {
    if (!board.equipment.get(item)) {
        return undefined;
    }

    const index = board.backpack.indexOf(item);
    if (index >= 0) {
        return { type: "BACKPACK", index };
    }
    for (const chess of board.chess.values()) {
        const slot = chess.equipment.indexOf(item);
        if (slot >= 0) {
            return { type: "EQUIPPED", chess: chess.ref, slot };
        }
    }

    return { type: "OVERFLOW" };
}

export function overflowChess(board: State): Query<Chess> {
    return board.chess.values().filter(({ ref }) => locateChess(board, ref)?.type === "OVERFLOW");
}

export function overflowEquipment(board: State): Query<Equipment> {
    return board.equipment
        .values()
        .filter(({ ref }) => locateEquipment(board, ref)?.type === "OVERFLOW");
}

export function getTile(
    match: MatchState,
    player: Ref<PlayerState>,
    position: TilePosition,
): TileState | undefined {
    const self = player.get(match);
    if (!self) {
        return undefined;
    }

    const { battlefield, definition } = self.board;
    const tile = get(battlefield.map, position);

    return tile && definition.inArea(player, position) ? tile.state : undefined;
}

export function getUnit(board: State, placement: Placement): Unit & Deployable {
    const unit = board.battlefield.units.get(placement.ref);
    if (!unit || !hasDeployable(unit)) {
        throw new RangeError(`unknown board unit: ${placement.ref.id}`);
    }

    return unit;
}

export type PlacementSnapshot = Initial & {
    readonly id: UnitId;
    readonly unit: FormationUnit;
};

export function snapshotPlacement(board: State, placement: Placement): PlacementSnapshot {
    const { tile, direction } = getUnit(board, placement).occupancy;

    return { id: placement.ref.id, unit: placement.unit, tile, direction };
}

export function getCard(board: State, unit: FormationUnit): InitialCard {
    if (unit.type === "OPERATOR") {
        return board.chess.get(unit.chess)!.operator.card;
    }

    const { associatedCards } = board.chess.get(unit.owner)!.operator;
    const card = associatedCards.find(
        ({ unitDefinition }) => unitDefinition.id === unit.definition.id,
    );
    if (!card) {
        throw new RangeError(`unknown summon card: ${unit.definition.id}`);
    }

    return card;
}

export function occupiedBy(board: State, tile: TilePosition, slot: Slot) {
    const occupied = at(board.battlefield, tile);

    return slot === "SUPPORT" ? occupied?.support : occupied?.occupant;
}

export function placementAt(board: State, tile: TilePosition, slot: Slot): Placement | undefined {
    const ref = occupiedBy(board, tile, slot);

    return ref ? board.placements.find((item) => item.ref === ref) : undefined;
}

export function remainingDeployments(board: State): number {
    return board.placements.reduce(
        (remaining, { unit }) => remaining - getCard(board, unit).definition.slot,
        board.deploymentLimit,
    );
}

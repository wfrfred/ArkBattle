import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Chess } from "../chess/chess.js";
import type { Equipment } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import type { FormationUnit, Placement, PlacementId, State } from "./board.js";

export function addChess(board: State, item: Chess): State {
    return { ...board, chess: board.chess.add(item.ref, item), nextChessId: board.nextChessId + 1 };
}

export function addEquipment(board: State, item: Equipment): State {
    return {
        ...board,
        equipment: board.equipment.add(item.ref, item),
        nextEquipmentId: board.nextEquipmentId + 1,
    };
}

export function removeChess(board: State, chess: Ref<Chess>): State {
    function belongsToChess(unit: FormationUnit): boolean {
        return (unit.type === "OPERATOR" ? unit.chess : unit.owner) === chess;
    }

    const { bench, placements } = board;

    return {
        ...board,
        chess: board.chess.remove(chess),
        bench: bench.some((unit) => unit && belongsToChess(unit))
            ? bench.map((unit) => (unit && belongsToChess(unit) ? null : unit))
            : bench,
        placements: placements.some(({ unit }) => belongsToChess(unit))
            ? placements.filter(({ unit }) => !belongsToChess(unit))
            : placements,
    };
}

export function removeEquipment(board: State, item: Ref<Equipment>): State {
    const index = board.backpack.indexOf(item);
    const next = replaceIn(board, ["equipment"], board.equipment.remove(item));

    return index < 0 ? next : replaceIn(next, ["backpack", index], null);
}

export function placeChess(board: State, chess: Ref<Chess>): State {
    const index = board.bench.lastIndexOf(null);

    return index < 0 ? board : replaceIn(board, ["bench", index], { type: "OPERATOR", chess });
}

export function placeEquipment(board: State, item: Ref<Equipment>): State {
    const index = board.backpack.indexOf(null);

    return index < 0 ? board : replaceIn(board, ["backpack", index], item);
}

export function placeOnField(
    board: State,
    unit: FormationUnit,
    position: Pick<Placement, "tile" | "direction">,
): { readonly board: State; readonly placement: Placement } {
    const placement: Placement = {
        id: board.nextPlacementId as PlacementId,
        unit,
        tile: [...position.tile],
        direction: position.direction,
    };

    return {
        board: {
            ...board,
            placements: [...board.placements, placement],
            nextPlacementId: placement.id + 1,
        },
        placement,
    };
}

export function setDeploymentLimit(
    match: MatchState,
    player: Ref<PlayerState>,
    limit: number,
): MatchState {
    assertNonnegativeSafeInteger(limit, "deployment limit");

    return replaceIn(match, ["players", player.index, "board", "deploymentLimit"], limit);
}

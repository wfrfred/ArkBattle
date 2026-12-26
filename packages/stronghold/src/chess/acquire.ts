import type { PlayerState } from "../player.js";
import type { Chess, ChessDefinition, ChessId } from "./chess.js";

export function acquireChess(player: PlayerState, definition: ChessDefinition): PlayerState {
    const { inventory, formation, roundStats } = player;
    const id = inventory.nextChessId as ChessId;
    const chess: Chess = {
        id,
        definition,
        equipment: new Array<null>(definition.equipmentSlots).fill(null),
        sellPrice: definition.sellPrice,
    };
    const bench = formation.bench.slice();
    const slot = bench.lastIndexOf(null);
    if (slot < 0) {
        return player;
    }
    bench[slot] = { type: "OPERATOR", chess: id };

    return {
        ...player,
        inventory: {
            ...inventory,
            chess: new Map(inventory.chess).set(id, chess),
            nextChessId: id + 1,
        },
        formation: { ...formation, bench },
        roundStats: { ...roundStats, acquired: roundStats.acquired + 1 },
    };
}

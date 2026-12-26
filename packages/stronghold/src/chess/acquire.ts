import { gainTriggerCount } from "../covenant/investor.js";
import type { MatchDefinition } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Chess, ChessDefinition, ChessId } from "./chess.js";

export function acquireChess(
    player: PlayerState,
    definition: ChessDefinition,
    rules: MatchDefinition,
): PlayerState {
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

    let next: PlayerState = {
        ...player,
        inventory: {
            ...inventory,
            chess: new Map(inventory.chess).set(id, chess),
            nextChessId: id + 1,
        },
        formation: { ...formation, bench },
        roundStats: { ...roundStats, acquired: roundStats.acquired + 1 },
    };

    if (definition.onAcquire) {
        const count = gainTriggerCount(rules, next);
        for (let i = 0; i < count; i++) {
            next = definition.onAcquire(next, id);
        }
    }
    return next;
}

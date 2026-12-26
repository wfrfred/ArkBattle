import { memberships } from "../covenant/index.js";
import { targetEffects } from "../effects.js";
import { garrisonsOf } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { ChessId } from "./chess.js";

export function getChessDetails(match: MatchState, player: PlayerIndex, id: ChessId) {
    const self = match.players[player];
    const chess = self?.inventory.chess.get(id);
    if (!self || !chess || self.inventory.pending.includes(id)) {
        return null;
    }
    const { placements, bench } = self.formation;
    const placement = placements.find(
        ({ entry }) => entry.type === "OPERATOR" && entry.chess === id,
    );
    return {
        chess,
        placement: placement ?? null,
        bench: placement
            ? null
            : bench.findIndex((entry) => entry?.type === "OPERATOR" && entry.chess === id),
        covenants: memberships(match, player, id),
        garrisons: garrisonsOf(match, player, id),
        effects: targetEffects(match, player, id),
    };
}

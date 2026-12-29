import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { memberships } from "../covenant/index.js";
import { credit } from "../economy.js";
import { reconcileFormation } from "../formation/summons.js";
import { garrisonsOf } from "../garrison.js";
import { dispatchLocal } from "../hook.js";
import { activePlayer, editablePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { releaseOperators } from "../pool/operations.js";
import type { Chess, ChessId } from "./chess.js";
import { mergeReturnedEquipment, removeCarriers } from "./inventory.js";
import { refill } from "./pending.js";
import { locateChess, type ChessLocation } from "./query.js";

export interface SaleQuote {
    readonly round: number;
    readonly player: PlayerIndex;
    readonly chess: ChessId;
    readonly price: number;
}

export function quoteSale(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
): SaleQuote | null {
    const self = editablePlayer(match, player);
    const located = self && locateChess(self, id);
    if (!located) {
        return null;
    }

    return { round: match.round, player: player.index, chess: id, price: located.chess.sellPrice };
}

function commitSale(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: Chess,
    location: ChessLocation,
): MatchState {
    const { id } = chess;
    const covenants = memberships(match, player, id);
    const sold = garrisonsOf(match, player, id);
    match = releaseOperators(match, player, [chess]);
    match = replaceIn(
        match,
        ["players", player.index],
        removeCarriers(player.get(match)!, new Set([id]), null),
    );
    match = reconcileFormation(match, player);

    const ordinal = player.get(match)!.roundStats.sold + 1;
    match = replaceIn(match, ["players", player.index, "roundStats", "sold"], ordinal);
    match = mergeReturnedEquipment(match, player, [chess]);
    match = credit(match, player, chess.sellPrice);

    for (const { source, definition, progress } of sold) {
        match = dispatchLocal(match, definition.sold, {
            player,
            chess,
            location,
            covenants,
            ordinal,
            source,
            progress,
        });
    }

    return refill(match, player);
}

export function sellChess(match: MatchState, player: Ref<PlayerState>, id: ChessId): MatchState {
    const self = activePlayer(match, player);
    const located = self && locateChess(self, id);

    return located ? commitSale(match, player, located.chess, located.location) : match;
}

export function sell(match: MatchState, player: Ref<PlayerState>, quote: SaleQuote): MatchState {
    if (quote.round !== match.round || quote.player !== player.index) {
        return match;
    }

    const self = editablePlayer(match, player);
    const located = self && locateChess(self, quote.chess);
    if (!located) {
        return match;
    }

    const { chess, location } = located;

    return chess.sellPrice === quote.price ? commitSale(match, player, chess, location) : match;
}

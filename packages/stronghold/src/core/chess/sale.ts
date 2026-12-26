import { memberships, type Covenant } from "../covenant/index.js";
import { credit } from "../economy.js";
import type { Placement } from "../formation/formation.js";
import { garrisonsOf } from "../garrison.js";
import { dispatch } from "../hook.js";
import { editablePlayer, type MatchState, updatePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { consumeBenefits, replaceOffer, type OfferId } from "../shop/shop.js";
import { acquireChess } from "./acquire.js";
import type { Chess, ChessId } from "./chess.js";
import { reclaimEquipment, removeFromInventory } from "./inventory.js";
import { refill } from "./pending.js";

export interface SaleContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly placement: Placement | null;
    readonly covenants: readonly Covenant[];
}

export interface SoldContext extends SaleContext {
    readonly price: number;
    readonly ordinal: number;
}

export type SaleDisposition =
    | { readonly type: "SELL" }
    | { readonly type: "EXCHANGE"; readonly offer: OfferId; readonly benefit: string };

export type SaleQuote =
    | { readonly type: "SELL"; readonly price: number }
    | { readonly type: "EXCHANGE"; readonly offer: OfferId };

function resolveSale(match: MatchState, player: PlayerIndex, id: ChessId) {
    const self = match.players[player];
    const chess = self?.inventory.chess.get(id);
    if (!chess || !self || self.eliminatedRound !== null || self.inventory.pending.includes(id)) {
        return null;
    }
    const placement =
        self.formation.placements.find(
            ({ entry }) => entry.type === "OPERATOR" && entry.chess === id,
        ) ?? null;
    const context = { player, chess, placement, covenants: memberships(match, player, id) };
    const disposition = self.strategy.definition.contributions?.sale?.(match, context);
    if (disposition?.type === "EXCHANGE" && self.shop.benefits.get(disposition.benefit)) {
        const offer = self.shop.slots.find((offer) => offer?.id === disposition.offer);
        if (offer?.product.type === "OPERATOR") {
            return {
                context,
                exchange: {
                    ...disposition,
                    definition: offer.product.definition,
                    price: offer.price,
                },
            };
        }
    }
    return { context, exchange: null };
}

export function quoteSale(match: MatchState, player: PlayerIndex, id: ChessId): SaleQuote | null {
    if (!editablePlayer(match, player)) {
        return null;
    }
    const sale = resolveSale(match, player, id);
    if (!sale) {
        return null;
    }
    return sale.exchange
        ? { type: "EXCHANGE", offer: sale.exchange.offer }
        : { type: "SELL", price: sale.context.chess.sellPrice };
}

export function sellChess(match: MatchState, player: PlayerIndex, id: ChessId): MatchState {
    const sale = resolveSale(match, player, id);
    if (!sale) {
        return match;
    }
    const { context, exchange } = sale;
    const { chess } = context;
    const sold = garrisonsOf(match, player, id);
    const ordinal = match.players[player]!.roundStats.sold + 1;
    match = updatePlayer(match, player, (state) => removeFromInventory(state, new Set([id])));
    if (exchange) {
        match = replaceOffer(match, player, exchange.offer, {
            product: { type: "OPERATOR", definition: chess.definition },
            price: exchange.price,
            frozen: false,
        });
        match = updatePlayer(match, player, (state) => ({
            ...state,
            shop: consumeBenefits(state.shop, [exchange.benefit]),
        }));
        match = reclaimEquipment(match, player, [chess]);
        return acquireChess(match, player, exchange.definition);
    }
    match = updatePlayer(match, player, (state) => ({
        ...state,
        roundStats: { ...state.roundStats, sold: ordinal },
    }));
    match = reclaimEquipment(match, player, [chess]);
    match = credit(match, player, chess.sellPrice);
    for (const { source, definition } of sold) {
        match = dispatch(match, definition.hooks?.sold, {
            ...context,
            price: chess.sellPrice,
            ordinal,
            source,
            path: [{ player, source }],
            retriggered: false,
        });
    }
    return refill(match, player);
}

export function sell(match: MatchState, player: PlayerIndex, id: ChessId): MatchState {
    return editablePlayer(match, player) ? sellChess(match, player, id) : match;
}

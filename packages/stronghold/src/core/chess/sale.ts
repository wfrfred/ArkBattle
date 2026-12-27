import { memberships, type Covenant } from "../covenant/index.js";
import { credit } from "../economy.js";
import { reconcileFormation } from "../formation/summons.js";
import { garrisonsOf } from "../garrison.js";
import { dispatch } from "../hook.js";
import { editablePlayer, type MatchState, replacePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { releaseOperator } from "../pool/index.js";
import { sample } from "../random.js";
import {
    canUseBenefit,
    consumeBenefits,
    replaceOffer,
    type Offer,
    type OfferId,
} from "../shop/shop.js";
import { storeAcquiredChess } from "./acquire.js";
import type { Chess, ChessDefinition, ChessId } from "./chess.js";
import { mergeReturnedEquipment, removeCarriers } from "./inventory.js";
import { refill } from "./pending.js";
import { locateChess, type ChessLocation } from "./query.js";

export interface SaleContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly location: ChessLocation;
    readonly covenants: readonly Covenant[];
}

export interface SoldContext extends SaleContext {
    readonly ordinal: number;
}

export interface ExchangeContext extends SaleContext {
    readonly offer: Offer<ChessDefinition>;
}

export interface ExchangeTerms {
    readonly price: number;
    readonly frozen: boolean;
    readonly benefit: string | null;
}

export interface ExchangeOption extends ExchangeTerms {
    readonly offer: OfferId;
}

export type SaleQuote = {
    readonly round: number;
    readonly player: PlayerIndex;
    readonly chess: ChessId;
} & (
    | { readonly type: "SELL"; readonly price: number }
    | { readonly type: "EXCHANGE"; readonly options: readonly ExchangeOption[] }
);

interface Sale {
    readonly context: SaleContext;
    readonly candidates: readonly {
        readonly option: ExchangeOption;
        readonly definition: ChessDefinition;
    }[];
}

function resolveSale(match: MatchState, player: PlayerIndex, id: ChessId): Sale | null {
    const self = match.players[player];
    const located = self && locateChess(self, id);
    if (!located || self.eliminatedRound !== null) {
        return null;
    }

    const context = { player, ...located, covenants: memberships(match, player, id) };
    const exchange = self.strategy.definition.contributions?.exchange;
    if (!exchange) {
        return { context, candidates: [] };
    }

    const candidates = self.shop.operators.flatMap((offer) => {
        if (!offer) {
            return [];
        }

        const terms = exchange(match, { ...context, offer });
        if (!terms || !canUseBenefit(self.shop, [], terms.benefit)) {
            return [];
        }

        const { price, frozen, benefit } = terms;

        return [
            {
                option: { offer: offer.id, price, frozen, benefit },
                definition: offer.definition,
            },
        ];
    });

    return { context, candidates };
}

export function quoteSale(match: MatchState, player: PlayerIndex, id: ChessId): SaleQuote | null {
    if (!editablePlayer(match, player)) {
        return null;
    }

    const sale = resolveSale(match, player, id);
    if (!sale) {
        return null;
    }

    const identity = { round: match.round, player, chess: id };

    return sale.candidates.length
        ? { ...identity, type: "EXCHANGE", options: sale.candidates.map(({ option }) => option) }
        : { ...identity, type: "SELL", price: sale.context.chess.sellPrice };
}

function matchesQuote({ context, candidates }: Sale, quote: SaleQuote): boolean {
    switch (quote.type) {
        case "SELL":
            return candidates.length === 0 && quote.price === context.chess.sellPrice;

        case "EXCHANGE":
            return (
                Array.isArray(quote.options) &&
                candidates.length > 0 &&
                candidates.length === quote.options.length &&
                candidates.every(({ option }, index) => {
                    const expected = quote.options[index];

                    return (
                        expected?.offer === option.offer &&
                        expected.price === option.price &&
                        expected.frozen === option.frozen &&
                        expected.benefit === option.benefit
                    );
                })
            );

        default:
            return false;
    }
}

function commitSale(match: MatchState, { context, candidates }: Sale): MatchState {
    const { chess, player } = context;
    const { id } = chess;
    const sold = candidates.length ? [] : garrisonsOf(match, player, id);
    match = releaseOperator(match, player, chess);
    match = replacePlayer(
        match,
        player,
        removeCarriers(match.players[player]!, new Set([id]), null),
    );
    match = reconcileFormation(match, player);

    if (candidates.length) {
        const draw = sample(match, player, candidates, 1);
        const { definition, option } = draw.value[0]!;
        match = replaceOffer(draw.state, player, option.offer, {
            definition: chess.definition,
            price: option.price,
            frozen: option.frozen,
        });
        const { benefit } = option;
        if (benefit !== null) {
            const self = match.players[player]!;
            match = replacePlayer(match, player, {
                ...self,
                shop: consumeBenefits(self.shop, [benefit]),
            });
        }

        const { state, value: finish } = storeAcquiredChess(match, player, definition, "NORMAL");

        return finish(mergeReturnedEquipment(state, player, [chess]));
    }

    const self = match.players[player]!;
    const ordinal = self.roundStats.sold + 1;
    match = replacePlayer(match, player, {
        ...self,
        roundStats: { ...self.roundStats, sold: ordinal },
    });
    match = mergeReturnedEquipment(match, player, [chess]);
    match = credit(match, player, chess.sellPrice);

    for (const { source, definition, progress } of sold) {
        match = dispatch(match, definition.hooks?.sold, {
            ...context,
            ordinal,
            source,
            progress,
        });
    }

    return refill(match, player);
}

export function sellChess(match: MatchState, player: PlayerIndex, id: ChessId): MatchState {
    const sale = resolveSale(match, player, id);

    return sale ? commitSale(match, sale) : match;
}

export function sell(match: MatchState, player: PlayerIndex, quote: SaleQuote): MatchState {
    if (quote.round !== match.round || quote.player !== player || !editablePlayer(match, player)) {
        return match;
    }

    const sale = resolveSale(match, player, quote.chess);

    return sale && matchesQuote(sale, quote) ? commitSale(match, sale) : match;
}

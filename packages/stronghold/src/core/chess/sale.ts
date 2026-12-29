import * as entries from "arkbattle/core/common/collection/entries.js";
import { resolve, type Contribution } from "arkbattle/core/common/contribution.js";
import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { memberships, type Covenant } from "../covenant/index.js";
import { credit } from "../economy.js";
import { removePlayerEffect, type PlayerEffectId } from "../effects.js";
import { reconcileFormation } from "../formation/summons.js";
import { garrisonsOf } from "../garrison.js";
import { dispatchLocal } from "../hook.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { releaseOperators } from "../pool/operations.js";
import { sample } from "../random.js";
import { setOperatorSlot, type Position, type Slot } from "../shop/index.js";
import { storeAcquiredChess } from "./acquire.js";
import type { Chess, ChessId, Input } from "./chess.js";
import { mergeReturnedEquipment, removeCarriers } from "./inventory.js";
import { refill } from "./pending.js";
import { locateChess, type ChessLocation } from "./query.js";

export interface SaleContext {
    readonly player: Ref<PlayerState>;
    readonly chess: Chess;
    readonly location: ChessLocation;
    readonly covenants: readonly Covenant[];
}

export interface SoldContext extends SaleContext {
    readonly ordinal: number;
}

export interface ExchangeContext extends SaleContext {
    readonly position: Position;
    readonly slot: NonNullable<Slot<Input>>;
}

export interface ExchangeTerms {
    readonly frozen: boolean;
    readonly consume: PlayerEffectId | null;
}

export type Exchange = (match: MatchState, context: ExchangeContext) => ExchangeTerms | null;

export function setExchangeContribution(
    self: PlayerState,
    entry: Contribution<Exchange>,
): PlayerState {
    return replaceIn(self, ["inventory", "exchange"], entries.set(self.inventory.exchange, entry));
}

export function removeExchangeContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["inventory", "exchange"], entries.remove(self.inventory.exchange, id));
}

export interface ExchangeOption extends ExchangeTerms {
    readonly position: Position;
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
        readonly product: Input;
    }[];
}

function resolveSale(match: MatchState, player: Ref<PlayerState>, id: ChessId): Sale | null {
    const self = player.get(match);
    const located = self && locateChess(self, id);
    if (!located || self.eliminatedRound !== null) {
        return null;
    }

    const context = { player, ...located, covenants: memberships(match, player, id) };
    const exchanges = resolve(self.inventory.exchange);
    if (!exchanges.length || !self.shop.definition.prices.has(located.chess.definition)) {
        return { context, candidates: [] };
    }

    const candidates = self.shop.page.operators.flatMap((slot, index) => {
        if (!slot) {
            return [];
        }

        const position: Position = { row: "operators", index };

        for (const exchange of exchanges) {
            const terms = exchange(match, { ...context, position, slot });
            if (
                terms &&
                (terms.consume === null || self.effects.some(({ id }) => id === terms.consume))
            ) {
                return [{ option: { position, ...terms }, product: slot.product }];
            }
        }

        return [];
    });

    return { context, candidates };
}

export function quoteSale(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
): SaleQuote | null {
    if (!editablePlayer(match, player)) {
        return null;
    }

    const sale = resolveSale(match, player, id);
    if (!sale) {
        return null;
    }

    const identity = { round: match.round, player: player.index, chess: id };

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
                        expected?.position.row === option.position.row &&
                        expected.position.index === option.position.index &&
                        expected.frozen === option.frozen &&
                        expected.consume === option.consume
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
    match = releaseOperators(match, player, [chess]);
    match = replaceIn(
        match,
        ["players", player.index],
        removeCarriers(player.get(match)!, new Set([id]), null),
    );
    match = reconcileFormation(match, player);

    if (candidates.length) {
        const draw = sample(match, player, candidates, 1);
        const { product, option } = draw.value[0]!;
        match = setOperatorSlot(draw.state, player, option.position.index, {
            product: { definition: chess.definition, form: chess.form },
            frozen: option.frozen,
        });

        if (option.consume !== null) {
            match = removePlayerEffect(match, player, option.consume);
        }

        const { state, value: finish } = storeAcquiredChess(match, player, product);

        return finish(mergeReturnedEquipment(state, player, [chess]));
    }

    const ordinal = player.get(match)!.roundStats.sold + 1;
    match = replaceIn(match, ["players", player.index, "roundStats", "sold"], ordinal);
    match = mergeReturnedEquipment(match, player, [chess]);
    match = credit(match, player, chess.sellPrice);

    for (const { source, definition, progress } of sold) {
        match = dispatchLocal(match, definition.sold, {
            ...context,
            ordinal,
            source,
            progress,
        });
    }

    return refill(match, player);
}

export function sellChess(match: MatchState, player: Ref<PlayerState>, id: ChessId): MatchState {
    const sale = resolveSale(match, player, id);

    return sale ? commitSale(match, sale) : match;
}

export function sell(match: MatchState, player: Ref<PlayerState>, quote: SaleQuote): MatchState {
    if (
        quote.round !== match.round ||
        quote.player !== player.index ||
        !editablePlayer(match, player)
    ) {
        return match;
    }

    const sale = resolveSale(match, player, quote.chess);

    return sale && matchesQuote(sale, quote) ? commitSale(match, sale) : match;
}

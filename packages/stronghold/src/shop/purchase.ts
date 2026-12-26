import { acquireChess } from "../chess/acquire.js";
import { acquireEquipment } from "../equipment/acquire.js";
import { preparingPlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { Product } from "./shop.js";

export interface PurchaseQuote {
    readonly slot: number;
    readonly type: Product["type"];
    readonly productId: string;
    readonly price: number;
}

export function quotePurchase(
    match: MatchState,
    index: PlayerIndex,
    slot: number,
): PurchaseQuote | null {
    const player = preparingPlayer(match, index);
    if (!player || player.choices.length > 0 || !Number.isSafeInteger(slot) || slot < 0) {
        return null;
    }

    const offer = player.shop.slots[slot];
    if (!offer) {
        return null;
    }

    const { product, price } = offer;
    if (!Number.isSafeInteger(price) || price < 0 || price > player.funds) {
        return null;
    }
    const destination =
        product.type === "OPERATOR" ? player.formation.bench : player.inventory.equipment;
    if (!destination.includes(null)) {
        return null;
    }

    return { slot, type: product.type, productId: product.definition.id, price };
}

export function purchase(match: MatchState, index: PlayerIndex, quote: PurchaseQuote): MatchState {
    const current = quotePurchase(match, index, quote.slot);
    if (
        !current ||
        current.type !== quote.type ||
        current.productId !== quote.productId ||
        current.price !== quote.price
    ) {
        return match;
    }

    return updatePlayer(match, index, (player) => {
        const { shop, roundStats } = player;
        const slots = shop.slots.slice();
        const { product } = slots[current.slot]!;
        slots[current.slot] = null;

        const paid = {
            ...player,
            shop: { ...shop, slots },
            funds: player.funds - current.price,
            roundStats: {
                ...roundStats,
                purchases: roundStats.purchases + 1,
                spent: roundStats.spent + current.price,
            },
        };
        return product.type === "OPERATOR"
            ? acquireChess(paid, product.definition, match.definition)
            : acquireEquipment(paid, product.definition);
    });
}

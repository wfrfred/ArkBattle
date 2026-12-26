import { acquireChess } from "../chess/acquire.js";
import { spend } from "../economy.js";
import { acquireEquipment } from "../equipment/index.js";
import { dispatch } from "../hook.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { purchaseAdjustments } from "../rules/shop.js";
import {
    consumeBenefits,
    replaceOffer,
    sameIdentifiers,
    type Offer,
    type OfferId,
    type Product,
} from "./shop.js";

export interface PurchaseContext {
    readonly player: PlayerIndex;
    readonly slot: number;
    readonly offer: Offer;
}

export type PriceAdjustment = { readonly benefit?: string } & (
    | { readonly type: "PRICE"; readonly price: number }
    | { readonly type: "DISCOUNT"; readonly amount: number; readonly minimum?: number }
    | { readonly type: "UPGRADE" }
);

export interface PurchasedContext extends PurchaseContext {
    readonly price: number;
    readonly delivery: Product;
    readonly benefits: readonly string[];
}

export interface PurchaseQuote {
    readonly slot: number;
    readonly offer: OfferId;
    readonly type: Product["type"];
    readonly productId: string;
    readonly deliveryId: string;
    readonly price: number;
    readonly benefits: readonly string[];
}

function upgraded(product: Product): Product | null {
    if (product.type === "OPERATOR") {
        const promotion = product.definition.promotion;
        return promotion && { type: "OPERATOR", definition: promotion.target };
    }
    const equipment = product.definition.upgrade;
    return equipment && { type: "EQUIPMENT", definition: equipment };
}

function resolvePurchase(
    match: MatchState,
    player: PlayerIndex,
    slot: number,
): PurchasedContext | null {
    const self = editablePlayer(match, player);
    if (!self || !Number.isSafeInteger(slot) || slot < 0) {
        return null;
    }
    const offer = self.shop.slots[slot];
    if (!offer || !Number.isSafeInteger(offer.price) || offer.price < 0) {
        return null;
    }
    const { product } = offer;
    const destination =
        product.type === "OPERATOR" ? self.formation.bench : self.inventory.equipment;
    if (!destination.includes(null)) {
        return null;
    }

    const context = { player, slot, offer };
    const adjustments = purchaseAdjustments(match, context).filter(
        (change) =>
            change.benefit === undefined || (self.shop.benefits.get(change.benefit) ?? 0) > 0,
    );
    const benefits = new Set<string>();
    let price = offer.price;
    let delivery = product;
    const fixed = adjustments
        .filter((change) => change.type === "PRICE")
        .sort((a, b) => a.price - b.price)[0];
    if (fixed) {
        price = fixed.price;
        if (fixed.benefit !== undefined) {
            benefits.add(fixed.benefit);
        }
    }
    for (const change of adjustments) {
        if (change.type === "DISCOUNT") {
            const reduced = Math.max(change.minimum ?? 0, price - change.amount);
            if (reduced >= price) {
                continue;
            }
            price = reduced;
        } else if (change.type === "UPGRADE" && delivery === product) {
            const target = upgraded(product);
            if (!target) {
                continue;
            }
            delivery = target;
        } else {
            continue;
        }
        if (change.benefit !== undefined) {
            benefits.add(change.benefit);
        }
    }
    if (!Number.isSafeInteger(price) || price < 0 || price > self.funds) {
        return null;
    }
    return { ...context, price, delivery, benefits: [...benefits] };
}

export function quotePurchase(
    match: MatchState,
    player: PlayerIndex,
    slot: number,
): PurchaseQuote | null {
    const current = resolvePurchase(match, player, slot);
    if (!current) {
        return null;
    }
    const { offer, price, delivery, benefits } = current;
    return {
        slot,
        offer: offer.id,
        type: offer.product.type,
        productId: offer.product.definition.id,
        deliveryId: delivery.definition.id,
        price,
        benefits,
    };
}

function deliver(match: MatchState, player: PlayerIndex, product: Product): MatchState {
    return product.type === "OPERATOR"
        ? acquireChess(match, player, product.definition)
        : acquireEquipment(match, player, product.definition);
}

export function takeOffer(match: MatchState, player: PlayerIndex, offerId: OfferId): MatchState {
    const offer = match.players[player]?.shop.slots.find((item) => item?.id === offerId);
    if (!offer) {
        return match;
    }
    const removed = replaceOffer(match, player, offerId, null);
    return removed === match ? match : deliver(removed, player, offer.product);
}

export function purchase(match: MatchState, player: PlayerIndex, quote: PurchaseQuote): MatchState {
    const current = resolvePurchase(match, player, quote.slot);
    if (
        !current ||
        current.offer.id !== quote.offer ||
        current.offer.product.type !== quote.type ||
        current.offer.product.definition.id !== quote.productId ||
        current.delivery.definition.id !== quote.deliveryId ||
        current.price !== quote.price ||
        !sameIdentifiers(current.benefits, quote.benefits)
    ) {
        return match;
    }

    const hooks = match.players[player]!.strategy.definition.hooks?.purchased;
    const paid = updatePlayer(spend(match, player, current.price), player, (self) => {
        const slots = self.shop.slots.slice();
        slots[current.slot] = null;
        return {
            ...self,
            shop: { ...consumeBenefits(self.shop, current.benefits), slots },
            roundStats: { ...self.roundStats, purchases: self.roundStats.purchases + 1 },
        };
    });
    return dispatch(deliver(paid, player, current.delivery), hooks, current);
}

import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { acquireChess } from "../chess/acquire.js";
import { spend } from "../economy.js";
import { acquireEquipment } from "../equipment/index.js";
import { dispatch } from "../hook.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { purchaseAdjustments } from "../rules/shop.js";
import {
    canUseBenefit,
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

export type PurchaseAdjustment = { readonly benefit: string | null } & (
    | { readonly type: "PRICE"; readonly price: number }
    | { readonly type: "DISCOUNT"; readonly amount: number; readonly minimum: number }
    | { readonly type: "UPGRADE" }
);

export interface PurchasedContext extends PurchaseContext {
    readonly price: number;
    readonly delivery: Product;
    readonly benefits: readonly string[];
}

export interface PurchaseQuote {
    readonly round: number;
    readonly player: PlayerIndex;
    readonly slot: number;
    readonly offer: OfferId;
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
    if (!offer) {
        return null;
    }

    const { product } = offer;
    const destination =
        product.type === "OPERATOR" ? self.formation.bench : self.inventory.equipment;
    if (!destination.includes(null)) {
        return null;
    }

    const context = { player, slot, offer };
    const adjustments = purchaseAdjustments(match, context);
    const benefits: string[] = [];
    let fixed: Extract<PurchaseAdjustment, { type: "PRICE" }> | null = null;

    for (const change of adjustments) {
        if (change.type !== "PRICE" || !canUseBenefit(self.shop, benefits, change.benefit)) {
            continue;
        }

        assertNonnegativeSafeInteger(change.price, "fixed purchase price");

        if (!fixed || change.price < fixed.price) {
            fixed = change;
        }
    }
    if (fixed && fixed.benefit !== null) {
        benefits.push(fixed.benefit);
    }

    let price = fixed ? fixed.price : offer.price;
    let delivery = product;

    for (const change of adjustments) {
        if (change.type === "PRICE" || !canUseBenefit(self.shop, benefits, change.benefit)) {
            continue;
        }
        if (change.type === "DISCOUNT") {
            assertNonnegativeSafeInteger(change.amount, "purchase discount");
            assertNonnegativeSafeInteger(change.minimum, "minimum purchase price");
            const reduced = Math.max(change.minimum, price - change.amount);
            if (reduced >= price) {
                continue;
            }

            price = reduced;
        } else {
            const target = delivery === product && upgraded(product);
            if (!target) {
                continue;
            }

            delivery = target;
        }
        if (change.benefit !== null) {
            benefits.push(change.benefit);
        }
    }

    return price <= self.funds ? { ...context, price, delivery, benefits } : null;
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
        player,
        slot,
        round: match.round,
        offer: offer.id,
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
    if (!current) {
        return match;
    }
    if (
        match.round !== quote.round ||
        current.offer.id !== quote.offer ||
        current.player !== quote.player ||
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

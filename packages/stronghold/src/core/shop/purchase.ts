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
    locateOffer,
    removeOffer,
    sameIdentifiers,
    type Offer,
    type OfferId,
    type Product,
} from "./shop.js";

export interface PurchaseContext {
    readonly player: PlayerIndex;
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
    readonly offer: OfferId;
    readonly deliveryId: Product["definition"]["id"];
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
    offerId: OfferId,
): PurchasedContext | null {
    const self = editablePlayer(match, player);
    const offer = self && locateOffer(self.shop, offerId)?.offer;
    if (!self || !offer) {
        return null;
    }

    const { product } = offer;
    const destination =
        product.type === "OPERATOR" ? self.formation.bench : self.inventory.equipment;
    if (!destination.includes(null)) {
        return null;
    }

    const context = { player, offer };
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
    let upgrade: Product | null = null;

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
            const target: Product | null = upgrade === null ? upgraded(product) : null;
            if (!target) {
                continue;
            }

            upgrade = target;
        }
        if (change.benefit !== null) {
            benefits.push(change.benefit);
        }
    }

    return price <= self.funds
        ? { ...context, price, delivery: upgrade ?? product, benefits }
        : null;
}

export function quotePurchase(
    match: MatchState,
    player: PlayerIndex,
    offerId: OfferId,
): PurchaseQuote | null {
    const current = resolvePurchase(match, player, offerId);
    if (!current) {
        return null;
    }

    const { offer, price, delivery, benefits } = current;

    return {
        player,
        round: match.round,
        offer: offer.id,
        deliveryId: delivery.definition.id,
        price,
        benefits,
    };
}

function deliver(
    match: MatchState,
    player: PlayerIndex,
    offer: Offer,
    product: Product,
): MatchState {
    if (product.type === "OPERATOR") {
        return acquireChess(match, player, product.definition);
    }

    const source = product.definition.id === offer.product.definition.id ? "POOL" : "GRANT";

    return acquireEquipment(match, player, product.definition, source);
}

export function takeOffer(match: MatchState, player: PlayerIndex, offerId: OfferId): MatchState {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const offer = locateOffer(self.shop, offerId)?.offer;
    if (!offer) {
        return match;
    }

    const shop = removeOffer(self.shop, offer);
    const removed = updatePlayer(match, player, (current) => ({ ...current, shop }));

    return deliver(removed, player, offer, offer.product);
}

export function purchase(match: MatchState, player: PlayerIndex, quote: PurchaseQuote): MatchState {
    const current = resolvePurchase(match, player, quote.offer);
    if (!current) {
        return match;
    }
    if (
        match.round !== quote.round ||
        current.player !== quote.player ||
        current.delivery.definition.id !== quote.deliveryId ||
        current.price !== quote.price ||
        !sameIdentifiers(current.benefits, quote.benefits)
    ) {
        return match;
    }

    const hooks = match.players[player]!.strategy.definition.hooks?.purchased;
    const paid = updatePlayer(spend(match, player, current.price), player, (self) => ({
        ...self,
        shop: consumeBenefits(removeOffer(self.shop, current.offer), current.benefits),
        roundStats: { ...self.roundStats, purchases: self.roundStats.purchases + 1 },
    }));

    return dispatch(deliver(paid, player, current.offer, current.delivery), hooks, current);
}

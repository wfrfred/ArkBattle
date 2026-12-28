import type { Ref } from "../common/ref.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { resolveForm } from "../chess/chess.js";
import { acquireChess } from "../chess/acquire.js";
import type { ItemReward } from "../decision/decision.js";
import { spend } from "../economy.js";
import { acquireEquipment } from "../equipment/index.js";
import { dispatch } from "../hook.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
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
    readonly player: Ref<PlayerState>;
    readonly offer: Offer;
}

export type PurchaseAdjustment = { readonly benefit: string | null } & (
    | { readonly type: "PRICE"; readonly price: number }
    | { readonly type: "DISCOUNT"; readonly amount: number; readonly minimum: number }
    | { readonly type: "UPGRADE" }
);

export interface PurchasedContext extends PurchaseContext {
    readonly price: number;
    readonly delivery: ItemReward;
    readonly benefits: readonly string[];
}

export interface PurchaseQuote {
    readonly round: number;
    readonly player: PlayerIndex;
    readonly offer: OfferId;
    readonly deliveryId: string;
    readonly price: number;
    readonly benefits: readonly string[];
}

function standardDelivery(definition: Product): ItemReward {
    return definition.type === "OPERATOR"
        ? { type: "OPERATOR", definition, form: "NORMAL" }
        : { type: "EQUIPMENT", definition, source: "POOL" };
}

function upgraded(definition: Product): ItemReward | null {
    if (definition.type === "OPERATOR") {
        return definition.golden && { type: "OPERATOR", definition, form: "GOLDEN" };
    }

    return (
        definition.upgrade && { type: "EQUIPMENT", definition: definition.upgrade, source: "GRANT" }
    );
}

function deliveryId(delivery: ItemReward): string {
    if (delivery.type === "EQUIPMENT") {
        return delivery.definition.id;
    }

    return resolveForm(delivery.definition, delivery.form).id;
}

function resolvePurchase(
    match: MatchState,
    player: Ref<PlayerState>,
    offerId: OfferId,
): PurchasedContext | null {
    const self = editablePlayer(match, player);
    const offer = self && locateOffer(self.shop, offerId)?.offer;
    if (!self || !offer) {
        return null;
    }

    const { definition } = offer;
    const destination =
        definition.type === "OPERATOR" ? self.formation.bench : self.inventory.equipment;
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
    let upgrade: ItemReward | null = null;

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
            const target: ItemReward | null = upgrade === null ? upgraded(definition) : null;
            if (!target) {
                continue;
            }

            upgrade = target;
        }
        if (change.benefit !== null) {
            benefits.push(change.benefit);
        }
    }

    return price <= self.economy.funds
        ? { ...context, price, delivery: upgrade ?? standardDelivery(definition), benefits }
        : null;
}

export function quotePurchase(
    match: MatchState,
    player: Ref<PlayerState>,
    offerId: OfferId,
): PurchaseQuote | null {
    const current = resolvePurchase(match, player, offerId);
    if (!current) {
        return null;
    }

    const { offer, price, delivery, benefits } = current;

    return {
        player: player.index,
        round: match.round,
        offer: offer.id,
        deliveryId: deliveryId(delivery),
        price,
        benefits,
    };
}

function deliver(match: MatchState, player: Ref<PlayerState>, delivery: ItemReward): MatchState {
    return delivery.type === "OPERATOR"
        ? acquireChess(match, player, delivery.definition, delivery.form)
        : acquireEquipment(match, player, delivery.definition, delivery.source);
}

export function takeOffer(
    match: MatchState,
    player: Ref<PlayerState>,
    offerId: OfferId,
): MatchState {
    const self = player.get(match);
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const offer = locateOffer(self.shop, offerId)?.offer;
    if (!offer) {
        return match;
    }

    const removed = replaceIn(
        match,
        ["players", player.index, "shop"],
        removeOffer(self.shop, offer),
    );

    return deliver(removed, player, standardDelivery(offer.definition));
}

export function purchase(
    match: MatchState,
    player: Ref<PlayerState>,
    quote: PurchaseQuote,
): MatchState {
    const current = resolvePurchase(match, player, quote.offer);
    if (!current) {
        return match;
    }
    if (
        match.round !== quote.round ||
        current.player.index !== quote.player ||
        deliveryId(current.delivery) !== quote.deliveryId ||
        current.price !== quote.price ||
        !sameIdentifiers(current.benefits, quote.benefits)
    ) {
        return match;
    }

    const hooks = player.get(match)!.strategy.definition.hooks?.purchased;
    const paid = spend(match, player, current.price);
    const self = player.get(paid)!;
    const next = replaceIn(paid, ["players", player.index], {
        ...self,
        shop: consumeBenefits(removeOffer(self.shop, current.offer), current.benefits),
        roundStats: { ...self.roundStats, purchases: self.roundStats.purchases + 1 },
    });

    return dispatch(deliver(next, player, current.delivery), hooks, current);
}

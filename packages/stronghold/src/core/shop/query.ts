import { resolve } from "arkbattle/core/common/contribution.js";
import type { Ref } from "../ref.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { allows } from "../restriction.js";
import {
    assertPriceModifier,
    isOperator,
    type Page,
    type Position,
    type Product,
    type Slot,
} from "./shop.js";

export function getSlot(page: Page, { row, index }: Position): Slot<Product> {
    return page[row][index] ?? null;
}

export function resolvePurchasePrice(
    match: MatchState,
    player: Ref<PlayerState>,
    product: Product,
): number {
    const { shop } = player.get(match)!;
    const base = shop.definition.prices.get(product.definition);
    if (base === undefined) {
        throw new RangeError("missing shop price");
    }

    const context = { player, product };
    let override: number | null = null;
    let discount = 0;

    for (const input of resolve(shop.purchasePrice)) {
        let modifier = input;
        if (typeof modifier === "function") {
            const value = modifier(match, context);
            if (value === null) {
                continue;
            }

            assertPriceModifier(value);
            modifier = value;
        }

        if (modifier.override !== null && (override === null || modifier.override < override)) {
            override = modifier.override;
        }

        discount += modifier.discount;
    }

    return Math.max(0, (override ?? base) - discount);
}

export function purchaseTerms(match: MatchState, player: Ref<PlayerState>, position: Position) {
    const self = editablePlayer(match, player);
    const slot = self && getSlot(self.shop.page, position);
    if (!self || !slot) {
        return null;
    }

    const { product } = slot;
    const destination = isOperator(product) ? self.formation.bench : self.inventory.equipment;
    if (!destination.includes(null)) {
        return null;
    }

    const price = resolvePurchasePrice(match, player, product);

    return price <= self.economy.funds ? { product, price } : null;
}

export function canPurchase(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position,
): boolean {
    return purchaseTerms(match, player, position) !== null;
}

function manualRefreshCost(match: MatchState, self: PlayerState) {
    const { shop } = self;
    const free =
        shop.freeRefreshes > 0 && allows(match, { player: self.ref }, shop.freeRefreshRestrictions);

    return { free, price: free ? 0 : shop.definition.refreshPrice };
}

export function resolveManualRefreshPrice(match: MatchState, player: Ref<PlayerState>): number {
    return manualRefreshCost(match, player.get(match)!).price;
}

export function manualRefreshTerms(match: MatchState, player: Ref<PlayerState>) {
    const self = editablePlayer(match, player);
    if (!self) {
        return null;
    }

    const cost = manualRefreshCost(match, self);

    return cost.price <= self.economy.funds ? cost : null;
}

export function canManualRefresh(match: MatchState, player: Ref<PlayerState>): boolean {
    return manualRefreshTerms(match, player) !== null;
}

export function canUpgrade(match: MatchState, player: Ref<PlayerState>): boolean {
    const self = editablePlayer(match, player);

    return (
        !!self && self.shop.upgradePrice !== null && self.shop.upgradePrice <= self.economy.funds
    );
}

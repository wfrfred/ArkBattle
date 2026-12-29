import { resolve, resolveEntries } from "arkbattle/core/common/contribution.js";
import type { Ref } from "../common/ref.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { isOperator, type Page, type Position, type Product, type Slot } from "./shop.js";

export function getSlot(page: Page, { row, index }: Position): Slot<Product> {
    return page[row][index] ?? null;
}

function purchasePrice(match: MatchState, self: PlayerState, product: Product) {
    const { shop } = self;
    const base = shop.definition.prices.get(product.definition);
    if (base === undefined) {
        throw new RangeError("missing shop price");
    }

    const context = { player: self.ref, product };
    const applicable = shop.purchasePrice.filter(({ value }) => value.applies(match, context));
    const entries = resolveEntries(applicable);
    const fixed = entries.find(({ value }) => value.override !== null);
    let price = fixed?.value.override ?? base;
    const consumed = new Set<string>();

    if (fixed?.value.once) {
        consumed.add(fixed.id);
    }
    for (const { id, value } of entries) {
        if (price === 0) {
            break;
        }
        if (value.discount > 0) {
            price = Math.max(0, price - value.discount);

            if (value.once) {
                consumed.add(id);
            }
        }
    }

    return { price, consumed };
}

export function resolvePurchasePrice(
    match: MatchState,
    player: Ref<PlayerState>,
    product: Product,
): number {
    return purchasePrice(match, player.get(match)!, product).price;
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

    const { price, consumed } = purchasePrice(match, self, product);

    return price <= self.economy.funds ? { product, price, consumed } : null;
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
        shop.freeRefreshes > 0 &&
        resolve(shop.freeRefreshRestrictions).every((restriction) =>
            restriction.allows(match, { player: self.ref }),
        );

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

import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { ChessDefinition } from "../chess/chess.js";
import type { Ref } from "../common/ref.js";
import type { PlayerEffectId } from "../effects.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import {
    isOperator,
    type Page,
    type Position,
    type Product,
    type PurchaseContext,
    type Slot,
} from "./shop.js";
import { collect } from "./source.js";

export function getSlot(page: Page, { row, index }: Position): Slot<Product> {
    return page[row][index] ?? null;
}

function purchaseAdjustments(match: MatchState, { player, product }: PurchaseContext) {
    const changes = collect(match, player, ({ contributions }, context) =>
        (contributions?.purchasePrice ?? []).map((resolve) =>
            resolve(match, { ...context, product }),
        ),
    );
    const definition = product.definition;
    if (definition.type === "OPERATOR") {
        for (const resolve of definition.contributions?.purchasePrice ?? []) {
            changes.push(resolve(match, { player, product }));
        }
    }

    return changes.filter((change) => change !== null);
}

export function purchaseUpgrade(match: MatchState, { player, product }: PurchaseContext) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.purchaseUpgrade ?? []).map((resolve) =>
            resolve(match, { ...context, product }),
        ),
    ).find((id) => id !== null);
}

function specialRefresh(match: MatchState, player: Ref<PlayerState>) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.specialRefresh ?? []).map((resolve) => resolve(match, context)),
    ).includes(true);
}

export function operatorFilters(match: MatchState, player: Ref<PlayerState>) {
    return collect(match, player, ({ contributions }, context) =>
        (contributions?.operatorEligible ?? []).map(
            (resolve) => (definition: ChessDefinition) =>
                resolve(match, { ...context, definition }),
        ),
    );
}

function purchasePrice(match: MatchState, player: Ref<PlayerState>, product: Product) {
    const base = player.get(match)!.shop.definition.prices.get(product.definition);
    if (base === undefined) {
        throw new RangeError("missing shop price");
    }

    const changes = purchaseAdjustments(match, { player, product });
    const fixed = changes.find((change) => change.type === "PRICE");
    let price = fixed?.price ?? base;
    assertNonnegativeSafeInteger(price, "specified price");
    const consume: PlayerEffectId[] = [];
    if (fixed && fixed.consume !== null) {
        consume.push(fixed.consume);
    }
    for (const change of changes) {
        if (change.type !== "DISCOUNT" || price === 0 || change.amount === 0) {
            continue;
        }

        assertNonnegativeSafeInteger(change.amount, "purchase discount");
        price = Math.max(0, price - change.amount);

        if (change.consume !== null) {
            consume.push(change.consume);
        }
    }

    return { price, consume };
}

export function resolvePurchasePrice(
    match: MatchState,
    player: Ref<PlayerState>,
    product: Product,
): number {
    return purchasePrice(match, player, product).price;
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

    const { price, consume } = purchasePrice(match, player, product);

    return price <= self.economy.funds ? { product, price, consume } : null;
}

export function canPurchase(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position,
): boolean {
    return purchaseTerms(match, player, position) !== null;
}

export function manualRefreshCost(match: MatchState, player: Ref<PlayerState>) {
    const { shop } = player.get(match)!;
    const free = shop.freeRefreshes > 0 && !specialRefresh(match, player);

    return { free, price: free ? 0 : shop.definition.refreshPrice };
}

export function resolveManualRefreshPrice(match: MatchState, player: Ref<PlayerState>): number {
    return manualRefreshCost(match, player).price;
}

export function canManualRefresh(match: MatchState, player: Ref<PlayerState>): boolean {
    const self = editablePlayer(match, player);

    return !!self && self.economy.funds >= resolveManualRefreshPrice(match, player);
}

export function canUpgrade(match: MatchState, player: Ref<PlayerState>): boolean {
    const self = editablePlayer(match, player);

    return (
        !!self && self.shop.upgradePrice !== null && self.shop.upgradePrice <= self.economy.funds
    );
}

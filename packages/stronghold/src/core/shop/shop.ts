import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import * as entries from "arkbattle/core/common/collection/entries.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type * as chess from "../chess/chess.js";
import type { Ref } from "../common/ref.js";
import type { PlayerEffectId } from "../effects.js";
import type * as equipment from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";

export type Product = chess.Input | equipment.Input;

export type Slot<P extends Product> = {
    readonly product: P;
    readonly frozen: boolean;
} | null;

export interface Page {
    readonly operators: readonly Slot<chess.Input>[];
    readonly equipment: readonly Slot<equipment.Input>[];
}

export interface Position {
    readonly row: keyof Page;
    readonly index: number;
}

export interface Level {
    readonly operatorSlots: number;
    readonly equipmentSlots: number;
    readonly upgradePrice: number | null;
}

export interface Definition {
    readonly levels: readonly Level[];
    readonly prices: ReadonlyMap<Product["definition"], number>;
    readonly refreshPrice: number;
    readonly upgradeDiscount: number;
}

export interface State {
    readonly definition: Definition;
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly page: Page;
    readonly purchasePrice: readonly Contribution<PurchasePrice>[];
    readonly purchaseUpgrade: readonly Contribution<PurchaseUpgrade>[];
    readonly specialRefresh: readonly Contribution<SpecialRefresh>[];
    readonly operatorEligible: readonly Contribution<OperatorEligible>[];
}

export interface Context {
    readonly player: Ref<PlayerState>;
}

export interface PurchaseContext extends Context {
    readonly product: Product;
}

export type PurchasePriceAdjustment = { readonly consume: PlayerEffectId | null } & (
    | { readonly type: "PRICE"; readonly price: number }
    | { readonly type: "DISCOUNT"; readonly amount: number }
);

export type PurchasePrice = (
    match: MatchState,
    context: PurchaseContext,
) => PurchasePriceAdjustment | null;

export type PurchaseUpgrade = (
    match: MatchState,
    context: PurchaseContext,
) => PlayerEffectId | null;

export type SpecialRefresh = (match: MatchState, context: Context) => boolean;

export type OperatorEligible = (
    match: MatchState,
    context: Context & { readonly definition: chess.ChessDefinition },
) => boolean;

export { isOperator } from "../chess/chess.js";

export function assertSlot(prices: Definition["prices"], slot: Slot<Product>): void {
    if (!slot) {
        return;
    }

    const { definition, form } = slot.product;
    if (form !== definition.normal && form !== definition.golden) {
        throw new RangeError("product form does not belong to its definition");
    }
    if (!prices.has(definition)) {
        throw new RangeError("missing shop price");
    }
}

export function initialize(definition: Definition): State {
    const { levels, prices } = definition;
    const first = levels[0];
    assert(first, "missing opening shop level", RangeError);
    assertNonnegativeSafeInteger(definition.refreshPrice, "refresh price");
    assertNonnegativeSafeInteger(definition.upgradeDiscount, "round upgrade discount");

    for (const price of prices.values()) {
        assertNonnegativeSafeInteger(price, "purchase price");
    }
    for (const [i, row] of levels.entries()) {
        const previous = levels[i - 1];
        assertNonnegativeSafeInteger(row.operatorSlots, "operator slots");
        assertNonnegativeSafeInteger(row.equipmentSlots, "equipment slots");

        if (
            previous &&
            (row.operatorSlots < previous.operatorSlots ||
                row.equipmentSlots < previous.equipmentSlots)
        ) {
            throw new RangeError("a shop upgrade cannot remove slots");
        }
        if (i === levels.length - 1) {
            assert(row.upgradePrice === null, "maximum shop level cannot be upgraded", RangeError);
        } else {
            assertNonnegativeSafeInteger(row.upgradePrice, "level upgrade price");
        }
    }

    return {
        definition,
        level: 1,
        upgradePrice: first.upgradePrice,
        freeRefreshes: 0,
        purchasePrice: [],
        purchaseUpgrade: [],
        specialRefresh: [],
        operatorEligible: [],
        page: {
            operators: new Array<null>(first.operatorSlots).fill(null),
            equipment: new Array<null>(first.equipmentSlots).fill(null),
        },
    };
}

export function setPurchasePriceContribution(
    self: PlayerState,
    entry: Contribution<PurchasePrice>,
): PlayerState {
    return replaceIn(self, ["shop", "purchasePrice"], entries.set(self.shop.purchasePrice, entry));
}

export function removePurchasePriceContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["shop", "purchasePrice"], entries.remove(self.shop.purchasePrice, id));
}

export function setPurchaseUpgradeContribution(
    self: PlayerState,
    entry: Contribution<PurchaseUpgrade>,
): PlayerState {
    return replaceIn(
        self,
        ["shop", "purchaseUpgrade"],
        entries.set(self.shop.purchaseUpgrade, entry),
    );
}

export function removePurchaseUpgradeContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["shop", "purchaseUpgrade"],
        entries.remove(self.shop.purchaseUpgrade, id),
    );
}

export function setSpecialRefreshContribution(
    self: PlayerState,
    entry: Contribution<SpecialRefresh>,
): PlayerState {
    return replaceIn(
        self,
        ["shop", "specialRefresh"],
        entries.set(self.shop.specialRefresh, entry),
    );
}

export function removeSpecialRefreshContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["shop", "specialRefresh"],
        entries.remove(self.shop.specialRefresh, id),
    );
}

export function setOperatorEligibleContribution(
    self: PlayerState,
    entry: Contribution<OperatorEligible>,
): PlayerState {
    return replaceIn(
        self,
        ["shop", "operatorEligible"],
        entries.set(self.shop.operatorEligible, entry),
    );
}

export function removeOperatorEligibleContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["shop", "operatorEligible"],
        entries.remove(self.shop.operatorEligible, id),
    );
}

import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import * as entries from "arkbattle/core/common/collection/entries.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import * as chess from "../chess/chess.js";
import type { Ref } from "../ref.js";
import type * as equipment from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type * as pool from "../pool/index.js";

export type Product = chess.Input | equipment.Input;

export interface Candidates {
    readonly operators: pool.View<chess.ChessDefinition>;
    readonly equipment: pool.View<equipment.EquipmentDefinition>;
}

export type Slot<P extends Product> = {
    readonly product: P;
    readonly frozen: boolean;
} | null;

export interface Page {
    readonly operators: readonly Slot<chess.Input>[];
    readonly equipment: readonly Slot<equipment.Input>[];
}

export type Row = keyof Page;

export interface Position<R extends Row = Row> {
    readonly row: R;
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
    readonly roundPurchases: number;
    readonly roundRefreshes: number;
    readonly roundManualRefreshes: number;
    readonly page: Page;
    readonly purchasePrice: readonly Contribution<PriceInput>[];
}

export interface PriceContext {
    readonly player: Ref<PlayerState>;
    readonly product: Product;
}

export interface PriceModifier {
    readonly override: number | null;
    readonly discount: number;
}

export type PriceInput =
    PriceModifier | ((match: MatchState, context: PriceContext) => PriceModifier | null);

export { isOperator } from "../chess/chess.js";

export function assertSlot<R extends Row>(
    prices: Definition["prices"],
    row: R,
    slot: Slot<Product>,
): asserts slot is Page[R][number] {
    if (!slot) {
        return;
    }

    if (row !== (chess.isOperator(slot.product) ? "operators" : "equipment")) {
        throw new RangeError("product does not belong to this shop row");
    }

    const { definition } = slot.product;
    if (
        !chess.isOperator(slot.product) &&
        slot.product.form !== slot.product.definition.normal &&
        slot.product.form !== slot.product.definition.golden
    ) {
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
        roundPurchases: 0,
        roundRefreshes: 0,
        roundManualRefreshes: 0,
        purchasePrice: [],
        page: {
            operators: new Array<null>(first.operatorSlots).fill(null),
            equipment: new Array<null>(first.equipmentSlots).fill(null),
        },
    };
}

export function resetRound(self: State): State {
    if (self.roundPurchases === 0 && self.roundRefreshes === 0 && self.roundManualRefreshes === 0) {
        return self;
    }

    return { ...self, roundPurchases: 0, roundRefreshes: 0, roundManualRefreshes: 0 };
}

export function assertPriceModifier({ override, discount }: PriceModifier): void {
    if (override !== null) {
        assertNonnegativeSafeInteger(override, "purchase price override");
    }

    assertNonnegativeSafeInteger(discount, "purchase discount");
}

export function setPurchasePriceContribution(
    self: PlayerState,
    entry: Contribution<PriceInput>,
): PlayerState {
    if (typeof entry.value !== "function") {
        assertPriceModifier(entry.value);
    }

    return replaceIn(self, ["shop", "purchasePrice"], entries.set(self.shop.purchasePrice, entry));
}

export function removePurchasePriceContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["shop", "purchasePrice"], entries.remove(self.shop.purchasePrice, id));
}

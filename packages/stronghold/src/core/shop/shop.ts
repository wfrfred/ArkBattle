import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import * as entries from "arkbattle/core/common/collection/entries.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type * as chess from "../chess/chess.js";
import type { Ref } from "../ref.js";
import type * as equipment from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Restriction } from "../restriction.js";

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
    readonly purchasePrice: readonly Contribution<PriceInput>[];
    readonly freeRefreshRestrictions: readonly Contribution<FreeRefreshRestriction>[];
    readonly operatorRestrictions: readonly Contribution<OperatorRestriction>[];
}

export interface Context {
    readonly player: Ref<PlayerState>;
}

export interface PriceContext extends Context {
    readonly product: Product;
}

export interface PriceModifier {
    readonly override: number | null;
    readonly discount: number;
}

export type PriceInput =
    PriceModifier | ((match: MatchState, context: PriceContext) => PriceModifier | null);

export type FreeRefreshRestriction = Restriction<Context>;

export interface OperatorContext extends Context {
    readonly definition: chess.ChessDefinition;
}

export type OperatorRestriction = Restriction<OperatorContext>;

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
        freeRefreshRestrictions: [],
        operatorRestrictions: [],
        page: {
            operators: new Array<null>(first.operatorSlots).fill(null),
            equipment: new Array<null>(first.equipmentSlots).fill(null),
        },
    };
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

export function setFreeRefreshRestriction(
    self: PlayerState,
    entry: Contribution<FreeRefreshRestriction>,
): PlayerState {
    return replaceIn(
        self,
        ["shop", "freeRefreshRestrictions"],
        entries.set(self.shop.freeRefreshRestrictions, entry),
    );
}

export function removeFreeRefreshRestriction(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["shop", "freeRefreshRestrictions"],
        entries.remove(self.shop.freeRefreshRestrictions, id),
    );
}

export function setOperatorRestriction(
    self: PlayerState,
    entry: Contribution<OperatorRestriction>,
): PlayerState {
    return replaceIn(
        self,
        ["shop", "operatorRestrictions"],
        entries.set(self.shop.operatorRestrictions, entry),
    );
}

export function removeOperatorRestriction(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["shop", "operatorRestrictions"],
        entries.remove(self.shop.operatorRestrictions, id),
    );
}

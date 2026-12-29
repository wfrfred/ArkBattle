import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type * as chess from "../chess/chess.js";
import type * as equipment from "../equipment/equipment.js";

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
}

export { isOperator } from "../chess/chess.js";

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
        page: {
            operators: new Array<null>(first.operatorSlots).fill(null),
            equipment: new Array<null>(first.equipmentSlots).fill(null),
        },
    };
}

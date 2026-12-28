import {
    assert,
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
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

export interface Initial {
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly page: Page;
}

export interface State {
    readonly definition: Definition;
    readonly level: number;
    readonly upgradePrice: number | null;
    readonly freeRefreshes: number;
    readonly page: Page;
}

export { isOperator } from "../chess/chess.js";

export function opening(definition: Definition): Initial {
    const level = definition.levels[0];
    assert(level, "missing opening shop level", RangeError);

    return {
        level: 1,
        upgradePrice: level.upgradePrice,
        freeRefreshes: 0,
        page: { operators: [], equipment: [] },
    };
}

export function expand(page: Page, level: Level): Page {
    function row<P extends Product>(slots: readonly Slot<P>[], capacity: number) {
        if (slots.length === capacity) {
            return slots;
        }

        return slots.concat(new Array<null>(capacity - slots.length).fill(null));
    }

    return {
        operators: row(page.operators, level.operatorSlots),
        equipment: row(page.equipment, level.equipmentSlots),
    };
}

export function initialize(definition: Definition, initial: Initial): State {
    const { levels, prices } = definition;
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

    const { level, page, upgradePrice, freeRefreshes } = initial;
    assertPositiveSafeInteger(level, "shop level");
    assertNonnegativeSafeInteger(freeRefreshes, "free refreshes");

    if (upgradePrice !== null) {
        assertNonnegativeSafeInteger(upgradePrice, "upgrade price");
    }

    const row = definition.levels[level - 1];
    assert(row, "unknown shop level", RangeError);

    if (row.upgradePrice === null) {
        assert(upgradePrice === null, "maximum shop level cannot be upgraded", RangeError);
    } else if (upgradePrice === null || upgradePrice > row.upgradePrice) {
        throw new RangeError("upgrade price outside the current level");
    }

    assert(
        page.operators.length <= row.operatorSlots && page.equipment.length <= row.equipmentSlots,
        "too many initial slots",
        RangeError,
    );

    function validateRow(slots: readonly Slot<Product>[], type: Product["definition"]["type"]) {
        for (const slot of slots) {
            if (!slot) {
                continue;
            }

            const { definition, form } = slot.product;
            if (
                definition.type !== type ||
                (form !== definition.normal && form !== definition.golden)
            ) {
                throw new RangeError("invalid product on initial shelf");
            }
            if (!prices.has(definition)) {
                throw new RangeError("missing shop price");
            }
        }
    }

    validateRow(page.operators, "OPERATOR");
    validateRow(page.equipment, "EQUIPMENT");

    return { definition, level, upgradePrice, freeRefreshes, page: expand(page, row) };
}

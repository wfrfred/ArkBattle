import { assert } from "arkbattle/core/common/assert.js";
import { resolve } from "arkbattle/core/common/contribution.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Ref } from "../common/ref.js";
import { spend } from "../economy.js";
import { dispatch, notify } from "../hook.js";
import { activePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import * as pool from "../pool/index.js";
import { beforeStock, manuallyRefreshed, refreshed } from "./hook.js";
import { discountUpgrade } from "./operations.js";
import { manualRefreshTerms } from "./query.js";
import { assertSlot, type Definition, type Page, type Product, type Slot } from "./shop.js";

function vacancies(slots: readonly Slot<Product>[]): number {
    return slots.filter((slot) => !slot?.frozen).length;
}

function fill<P extends Product>(
    slots: readonly Slot<P>[],
    products: readonly P[],
): readonly Slot<P>[] {
    let index = 0;

    return slots.map((slot) => {
        if (slot?.frozen) {
            return slot;
        }

        const product = products[index++];

        return product ? { product, frozen: false } : null;
    });
}

function unlock(page: Page): Page {
    function thaw<P extends Product>(slot: Slot<P>): Slot<P> {
        return slot?.frozen ? { product: slot.product, frozen: false } : slot;
    }

    return { operators: page.operators.map(thaw), equipment: page.equipment.map(thaw) };
}

function assertStock(prices: Definition["prices"], pending: Page, updated: Page): void {
    for (const row of ["operators", "equipment"] as const) {
        assert(updated[row].length === pending[row].length, "cannot resize shop row", RangeError);

        for (const [index, slot] of updated[row].entries()) {
            const retained = pending[row][index];
            if (retained?.frozen) {
                assert(
                    slot?.product.definition === retained.product.definition &&
                        slot.product.form === retained.product.form,
                    "cannot replace frozen product",
                    RangeError,
                );
            }

            assertSlot(prices, slot);
        }
    }
}

function stock(match: MatchState, player: Ref<PlayerState>, slots: Page): MatchState {
    const {
        level,
        operatorRestrictions,
        definition: { prices },
    } = player.get(match)!.shop;
    const filters = resolve(operatorRestrictions);
    const operators = pool
        .operators(match, player)
        .filter(
            ({ definition }) =>
                definition.tier <= level &&
                prices.has(definition) &&
                filters.every((restriction) => restriction.allows(match, { player, definition })),
        );
    const equipment = pool
        .equipment(match)
        .filter(({ definition }) => definition.tier <= level && prices.has(definition));

    const units = pool.draw(match, player, operators, vacancies(slots.operators));
    const items = pool.draw(units.state, player, equipment, vacancies(slots.equipment));
    const pending: Page = {
        operators: fill(
            slots.operators,
            units.value.map((definition) => ({ definition, form: definition.normal })),
        ),
        equipment: fill(
            slots.equipment,
            items.value.map((definition) => ({ definition, form: definition.normal })),
        ),
    };
    const { state, value: updated } = dispatch(items.state, beforeStock, { player }, pending);

    assertStock(prices, pending, updated);

    const page = unlock(updated);
    match = replaceIn(state, ["players", player.index, "shop", "page"], page);

    return notify(match, refreshed, { player, page });
}

export function refresh(match: MatchState, player: Ref<PlayerState>): MatchState {
    const self = activePlayer(match, player);
    if (!self) {
        return match;
    }

    const { page } = self.shop;
    match = replaceIn(
        match,
        ["players", player.index, "roundStats", "refreshes"],
        self.roundStats.refreshes + 1,
    );

    return stock(match, player, {
        operators: page.operators.map(() => null),
        equipment: page.equipment.map(() => null),
    });
}

export function manualRefresh(match: MatchState, player: Ref<PlayerState>): MatchState {
    const terms = manualRefreshTerms(match, player);
    if (!terms) {
        return match;
    }

    const { free, price } = terms;
    const self = player.get(match)!;
    const manualNumber = self.roundStats.manualRefreshes + 1;
    if (free) {
        match = replaceIn(
            match,
            ["players", player.index, "shop", "freeRefreshes"],
            self.shop.freeRefreshes - 1,
        );
    } else {
        match = spend(match, player, price);
    }

    match = replaceIn(
        match,
        ["players", player.index, "roundStats", "manualRefreshes"],
        manualNumber,
    );
    match = refresh(match, player);

    return notify(match, manuallyRefreshed, { player, manualNumber, price });
}

export function replenish(match: MatchState, player: Ref<PlayerState>): MatchState {
    const { shop } = player.get(match)!;
    if (match.round > 1) {
        match = discountUpgrade(match, player, shop.definition.upgradeDiscount);
    }

    const { page } = shop;
    if (!vacancies(page.operators) && !vacancies(page.equipment)) {
        return replaceIn(match, ["players", player.index, "shop", "page"], unlock(page));
    }

    return stock(match, player, page);
}

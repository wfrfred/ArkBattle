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

function unlock<P extends Product>(slot: Slot<P>): Slot<P> {
    return slot?.frozen ? { product: slot.product, frozen: false } : slot;
}

function publishRow<P extends Product>(
    prices: Definition["prices"],
    retained: readonly Slot<P>[],
    stocked: readonly Slot<P>[],
    current: readonly Slot<P>[],
): readonly Slot<P>[] {
    return current.map((slot, i) => {
        // 补货期间可以取走或替换冻结商品，也可以升本增加空位。
        const kept = retained[i];
        if (kept?.frozen) {
            return slot === kept ? unlock(kept) : slot;
        }
        if (i >= retained.length) {
            return slot;
        }

        const next = stocked[i] ?? null;
        assertSlot(prices, next);

        return next;
    });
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
    const result = dispatch(items.state, beforeStock, { player }, pending);
    const current = player.get(result.state)!.shop.page;
    const page: Page = {
        operators: publishRow(prices, slots.operators, result.value.operators, current.operators),
        equipment: publishRow(prices, slots.equipment, result.value.equipment, current.equipment),
    };
    match = replaceIn(result.state, ["players", player.index, "shop", "page"], page);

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
        return replaceIn(match, ["players", player.index, "shop", "page"], {
            operators: page.operators.map(unlock),
            equipment: page.equipment.map(unlock),
        });
    }

    return stock(match, player, page);
}

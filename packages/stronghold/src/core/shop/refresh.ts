import { assert } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Ref } from "../ref.js";
import { spend } from "../economy.js";
import { dispatch, notify } from "../hook.js";
import { activePlayer, type MatchState, type Result } from "../match.js";
import type { PlayerState } from "../player.js";
import * as pool from "../pool/index.js";
import {
    beforeDraw,
    beforeStock,
    manuallyRefreshed,
    refreshed,
    type RefreshContext,
} from "./hook.js";
import { canManualRefresh } from "./query.js";
import {
    assertSlot,
    type Candidates,
    type Definition,
    type Page,
    type Product,
    type Slot,
} from "./shop.js";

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

            assertSlot(prices, row, slot);
        }
    }
}

function candidates(match: MatchState, self: PlayerState): Candidates {
    const {
        level,
        definition: { prices },
    } = self.shop;
    const eligible = ({ definition }: pool.Entry<Product["definition"]>) =>
        definition.tier <= level && prices.has(definition);

    return {
        operators: pool.operators(match, self.ref).filter(eligible),
        equipment: pool.equipment(match).filter(eligible),
    };
}

function drawPage(
    match: MatchState,
    player: Ref<PlayerState>,
    slots: Page,
    { operators, equipment }: Candidates,
): Result<Page> {
    const units = pool.draw(match, player, operators, vacancies(slots.operators));
    const items = pool.draw(units.state, player, equipment, vacancies(slots.equipment));
    const page: Page = {
        operators: fill(
            slots.operators,
            units.value.map((definition) => ({ definition, form: definition.normal })),
        ),
        equipment: fill(
            slots.equipment,
            items.value.map((definition) => ({ definition, form: definition.normal })),
        ),
    };

    return { state: items.state, value: page };
}

function stock(match: MatchState, context: RefreshContext): MatchState {
    const { player, source } = context;
    const self = activePlayer(match, player);
    if (!self) {
        return match;
    }

    let slots = self.shop.page;
    if (source === "ROUND") {
        if (!vacancies(slots.operators) && !vacancies(slots.equipment)) {
            return replaceIn(match, ["players", player.index, "shop", "page"], unlock(slots));
        }
    } else {
        match = replaceIn(
            match,
            ["players", player.index, "roundStats", "refreshes"],
            self.roundStats.refreshes + 1,
        );
        slots = {
            operators: slots.operators.map(() => null),
            equipment: slots.equipment.map(() => null),
        };
    }

    const filtered = dispatch(match, beforeDraw, context, candidates(match, self));
    const drawn = drawPage(filtered.state, player, slots, filtered.value);
    const { state, value } = dispatch(drawn.state, beforeStock, context, drawn.value);

    assertStock(self.shop.definition.prices, drawn.value, value);

    const page = unlock(value);
    match = replaceIn(state, ["players", player.index, "shop", "page"], page);

    return notify(match, refreshed, { ...context, page });
}

export function refresh(match: MatchState, player: Ref<PlayerState>): MatchState {
    return stock(match, { player, source: "RULE" });
}

export function roundRefresh(match: MatchState, player: Ref<PlayerState>): MatchState {
    return stock(match, { player, source: "ROUND" });
}

export function manualRefresh(match: MatchState, player: Ref<PlayerState>): MatchState {
    if (!canManualRefresh(match, player)) {
        return match;
    }

    const { shop, roundStats } = player.get(match)!;
    const manualNumber = roundStats.manualRefreshes + 1;
    let price = 0;

    if (shop.freeRefreshes > 0) {
        match = replaceIn(
            match,
            ["players", player.index, "shop", "freeRefreshes"],
            shop.freeRefreshes - 1,
        );
    } else {
        price = shop.definition.refreshPrice;
        match = spend(match, player, price);
    }

    match = replaceIn(
        match,
        ["players", player.index, "roundStats", "manualRefreshes"],
        manualNumber,
    );
    match = stock(match, { player, source: "MANUAL" });

    return notify(match, manuallyRefreshed, { player, manualNumber, price });
}

import { replaceIn } from "arkbattle/core/common/object.js";
import { acquireChess } from "../chess/acquire.js";
import type { Ref } from "../common/ref.js";
import { spend } from "../economy.js";
import { acquireEquipment } from "../equipment/acquire.js";
import { dispatch, notify } from "../hook.js";
import { activePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { beforeDelivery, purchased } from "./hook.js";
import { getSlot, purchaseTerms } from "./query.js";
import {
    isOperator,
    removePurchasePriceContribution,
    type Position,
    type Product,
} from "./shop.js";

function deliver(match: MatchState, player: Ref<PlayerState>, product: Product): MatchState {
    return isOperator(product)
        ? acquireChess(match, player, product)
        : acquireEquipment(match, player, product, "POOL");
}

export function take(
    match: MatchState,
    player: Ref<PlayerState>,
    positions: readonly Position[],
): MatchState {
    const self = activePlayer(match, player);
    if (!self) {
        return match;
    }

    let { page } = self.shop;
    const goods: Product[] = [];

    for (const position of positions) {
        const slot = getSlot(page, position);
        if (slot) {
            goods.push(slot.product);
            page = replaceIn(page, [position.row, position.index], null);
        }
    }

    match = replaceIn(match, ["players", player.index, "shop", "page"], page);

    for (const product of goods) {
        match = deliver(match, player, product);
    }

    return match;
}

export function purchase(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position,
): MatchState {
    const terms = purchaseTerms(match, player, position);
    if (!terms) {
        return match;
    }

    const { product, price, consumed } = terms;
    match = spend(match, player, price);
    let self = player.get(match)!;

    for (const id of consumed) {
        self = removePurchasePriceContribution(self, id);
    }

    match = replaceIn(match, ["players", player.index], {
        ...self,
        shop: replaceIn(self.shop, ["page", position.row, position.index], null),
        roundStats: { ...self.roundStats, purchases: self.roundStats.purchases + 1 },
    });

    const context = { player, position, product, price };
    const { state, value: delivery } = dispatch(match, beforeDelivery, context, product);
    if (delivery.definition !== product.definition) {
        throw new RangeError("delivery must retain the purchased definition");
    }

    match = deliver(state, player, delivery);

    return notify(match, purchased, { ...context, delivery });
}

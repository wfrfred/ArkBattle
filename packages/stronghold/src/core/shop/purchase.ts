import { replaceIn } from "arkbattle/core/common/object.js";
import { acquireChess } from "../chess/acquire.js";
import type { Ref } from "../common/ref.js";
import { spend } from "../economy.js";
import { removePlayerEffect } from "../effects.js";
import { acquireEquipment } from "../equipment/acquire.js";
import { upgradeInput } from "../equipment/equipment.js";
import { notify } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { purchased } from "./hook.js";
import { getSlot, purchaseTerms, purchaseUpgrade } from "./query.js";
import { isOperator, type Position, type Product } from "./shop.js";

function upgraded(product: Product): Product | null {
    if (!isOperator(product)) {
        return upgradeInput(product);
    }

    const { definition, form } = product;

    return form === definition.normal && definition.golden
        ? { definition, form: definition.golden }
        : null;
}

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
    const self = player.get(match);
    if (self?.eliminatedRound !== null) {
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

    const { product, price, consume } = terms;
    const upgrade = purchaseUpgrade(match, { player, product });
    const delivery = upgrade !== undefined ? upgraded(product) : null;
    match = spend(match, player, price);
    const self = player.get(match)!;
    match = replaceIn(match, ["players", player.index], {
        ...self,
        shop: replaceIn(self.shop, ["page", position.row, position.index], null),
        roundStats: { ...self.roundStats, purchases: self.roundStats.purchases + 1 },
    });

    for (const id of consume) {
        match = removePlayerEffect(match, player, id);
    }
    if (delivery && upgrade !== undefined) {
        match = removePlayerEffect(match, player, upgrade);
    }

    const context = { player, position, product, price, delivery: delivery ?? product };
    match = deliver(match, player, context.delivery);

    return notify(match, purchased, context);
}

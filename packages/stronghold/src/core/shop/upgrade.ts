import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { spend } from "../economy.js";
import { dispatch } from "../hook.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { sameStock, snapshot, type Offer, type Product, type ShopSnapshot } from "./shop.js";
import { drawStock, planStock, type StockTarget } from "./stock.js";

export interface UpgradeQuote extends ShopSnapshot {
    readonly player: PlayerIndex;
    readonly level: number;
    readonly price: number;
    readonly round: number;
}

export interface ShopUpgradedContext {
    readonly player: PlayerIndex;
    readonly previousLevel: number;
    readonly level: number;
    readonly price: number;
}

export function discountUpgrade(
    match: MatchState,
    player: PlayerIndex,
    amount: number,
): MatchState {
    assertNonnegativeSafeInteger(amount, "upgrade discount");

    if (!amount) {
        return match;
    }

    return updatePlayer(match, player, (self) => {
        const { shop } = self;
        if (shop.upgradePrice === null || shop.upgradePrice === 0) {
            return self;
        }

        const upgradePrice = Math.max(0, shop.upgradePrice - amount);

        return { ...self, shop: { ...shop, upgradePrice } };
    });
}

function prepareUpgrade(match: MatchState, player: PlayerIndex) {
    const self = editablePlayer(match, player);
    if (!self) {
        return null;
    }

    const { definition, level, upgradePrice: price } = self.shop;
    const row = definition.levels[level];
    if (!row || price === null || price > self.funds) {
        return null;
    }

    const quote: UpgradeQuote = {
        player,
        level,
        price,
        round: match.round,
        ...snapshot(self.shop),
    };
    const added: StockTarget[] = [];

    function expand<P extends Product>(
        type: P["type"],
        offers: readonly (Offer<P> | null)[],
        capacity: number,
    ) {
        const expanded = offers.slice();

        while (expanded.length < capacity) {
            added.push({ type, index: expanded.length });
            expanded.push(null);
        }

        return expanded;
    }

    const shop = {
        ...self.shop,
        level: level + 1,
        upgradePrice: row.upgradePrice,
        operators: expand("OPERATOR", self.shop.operators, row.operatorSlots),
        equipment: expand("EQUIPMENT", self.shop.equipment, row.equipmentSlots),
    };
    const stock =
        definition.stockOnUpgrade && added.length
            ? planStock(match, player, shop, added, [], true)
            : null;

    return { quote, shop, stock };
}

export function quoteUpgrade(match: MatchState, player: PlayerIndex): UpgradeQuote | null {
    return prepareUpgrade(match, player)?.quote ?? null;
}

export function upgradeShop(
    match: MatchState,
    player: PlayerIndex,
    quote: UpgradeQuote,
): MatchState {
    const plan = prepareUpgrade(match, player);
    if (!plan) {
        return match;
    }
    if (
        plan.quote.player !== quote.player ||
        plan.quote.price !== quote.price ||
        plan.quote.level !== quote.level ||
        plan.quote.round !== quote.round ||
        !sameStock(plan.quote, quote)
    ) {
        return match;
    }

    const { quote: current, shop, stock } = plan;
    const self = match.players[player]!;
    const result = stock && drawStock(match, player, stock);
    const next = updatePlayer(
        spend(result?.state ?? match, player, current.price),
        player,
        (paid) => ({
            ...paid,
            shop: result?.value.shop ?? shop,
        }),
    );

    return dispatch(next, self.strategy.definition.hooks?.shopUpgraded, {
        player,
        previousLevel: current.level,
        level: shop.level,
        price: current.price,
    });
}

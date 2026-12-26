import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { spend } from "../economy.js";
import { dispatch } from "../hook.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { slotTypes } from "./shop.js";
import { planStock } from "./stock.js";

export interface UpgradeQuote {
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

    if (!match.definition.shop || !amount) {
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
    const definition = match.definition.shop;
    if (!self || !definition) {
        return null;
    }

    const { level, upgradePrice: price } = self.shop;
    const row = definition.levels[level];
    if (!row || price === null || price > self.funds) {
        return null;
    }

    const quote: UpgradeQuote = { player, level, price, round: match.round };
    const added = slotTypes(definition, level + 1)
        .map((type, slot) => ({ slot, type }))
        .slice(self.shop.slots.length);
    const shop = {
        ...self.shop,
        level: level + 1,
        upgradePrice: row.upgradePrice,
        slots: self.shop.slots.concat(added.map(() => null)),
    };
    if (!definition.stockOnUpgrade || !added.length) {
        return { quote, shop, stock: null };
    }

    const stock = planStock({ ...self, shop }, definition, added, [], false);

    return stock && { quote, shop, stock };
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
        plan.quote.round !== quote.round
    ) {
        return match;
    }

    const { quote: current, shop, stock } = plan;
    const self = match.players[player]!;
    const result = stock?.draw();
    const next = updatePlayer(spend(match, player, current.price), player, (paid) => ({
        ...paid,
        rngState: result?.rngState ?? paid.rngState,
        shop: result?.shop ?? shop,
    }));

    return dispatch(next, self.strategy.definition.hooks?.shopUpgraded, {
        player,
        previousLevel: current.level,
        level: shop.level,
        price: current.price,
    });
}

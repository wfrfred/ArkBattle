import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { spend } from "../economy.js";
import { dispatch } from "../hook.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { shopLevels, slotTypes } from "./shop.js";
import { planStock } from "./stock.js";

export interface UpgradeQuote {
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
    oncePerLevel?: string,
): MatchState {
    assertNonnegativeSafeInteger(amount, "upgrade discount");
    return updatePlayer(match, player, (self) => {
        const { shop } = self;
        if (
            shop.upgradePrice === null ||
            (oncePerLevel !== undefined && shop.upgradeDiscounts.has(oncePerLevel))
        ) {
            return self;
        }
        const upgradePrice = Math.max(0, shop.upgradePrice - amount);
        if (upgradePrice === shop.upgradePrice && oncePerLevel === undefined) {
            return self;
        }
        const upgradeDiscounts = new Set(shop.upgradeDiscounts);
        if (oncePerLevel !== undefined) {
            upgradeDiscounts.add(oncePerLevel);
        }
        return { ...self, shop: { ...shop, upgradePrice, upgradeDiscounts } };
    });
}

function prepareUpgrade(match: MatchState, player: PlayerIndex) {
    const self = editablePlayer(match, player);
    if (!self) {
        return null;
    }
    const { level, upgradePrice: price } = self.shop;
    const definition = match.definition.shop ?? {};
    const levels = shopLevels(definition);
    const row = levels[level];
    if (!row || price === null || !Number.isSafeInteger(price) || price < 0 || price > self.funds) {
        return null;
    }
    const quote: UpgradeQuote = { level, price, round: match.round };
    const upgradePrice = level + 1 === levels.length ? null : row.upgradePrice;
    const slots = self.shop.slots.slice();
    const types = slotTypes(definition, level + 1);
    const added = types.map((type, slot) => ({ slot, type })).slice(slots.length);
    slots.push(...added.map(() => null));
    const shop = {
        ...self.shop,
        level: level + 1,
        upgradePrice,
        slots,
        upgradeDiscounts: new Set<string>(),
    };
    if (!definition.stockOnUpgrade || !added.length) {
        return { quote, shop, stock: null };
    }
    const stock = planStock({ ...self, shop }, definition, added, []);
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
    if (
        !plan ||
        plan.quote.price !== quote.price ||
        plan.quote.level !== quote.level ||
        plan.quote.round !== quote.round
    ) {
        return match;
    }
    const { quote: current, shop, stock } = plan;
    const self = match.players[player]!;
    const result = stock?.draw(self.rngState, shop.nextOfferId);
    if (result) {
        for (const [slot, offer] of result.offers) {
            shop.slots[slot] = offer;
        }
    }
    const next = updatePlayer(spend(match, player, current.price), player, (paid) => ({
        ...paid,
        rngState: result?.rngState ?? self.rngState,
        shop: { ...shop, nextOfferId: result?.nextOfferId ?? shop.nextOfferId },
    }));
    return dispatch(next, self.strategy.definition.hooks?.shopUpgraded, {
        player,
        previousLevel: current.level,
        level: shop.level,
        price: current.price,
    });
}

import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { spend } from "../economy.js";
import { editablePlayer, updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { notifyRefresh, refreshRequirements } from "../rules/shop.js";
import { consumeBenefits, sameIdentifiers, slotTypes, type Offer, type OfferId } from "./shop.js";
import { planStock, type RefreshRequirement, type StockPlan, type StockSlot } from "./stock.js";
import { discountUpgrade } from "./upgrade.js";

export type RefreshReason = "OPENING" | "ROUND" | "MANUAL" | "SPECIAL" | "COMMAND";

export interface RefreshContext {
    readonly player: PlayerIndex;
    readonly level: number;
    readonly reason: RefreshReason;
    readonly retained: readonly Offer[];
    readonly price: number;
    readonly free: boolean;
}

export interface ShopRefreshedContext extends RefreshContext {
    readonly offers: readonly Offer[];
    readonly manualNumber: number | null;
}

export interface RefreshQuote {
    readonly round: number;
    readonly level: number;
    readonly reason: "MANUAL" | "SPECIAL";
    readonly price: number;
    readonly useFreeRefresh: boolean;
    readonly nextOfferId: number;
    readonly retained: readonly OfferId[];
    readonly benefits: readonly string[];
}

export function grantRefreshes(
    match: MatchState,
    player: PlayerIndex,
    count: number,
    kind: "FREE" | "SPECIAL" = "FREE",
): MatchState {
    assertNonnegativeSafeInteger(count, "refresh count");
    if (count === 0) {
        return match;
    }
    const key = kind === "SPECIAL" ? "specialRefreshes" : "freeRefreshes";
    return updatePlayer(match, player, (self) => ({
        ...self,
        shop: { ...self.shop, [key]: self.shop[key] + count },
    }));
}

interface RefreshPlan {
    readonly context: RefreshContext;
    readonly stock: StockPlan;
    readonly slots: readonly (Offer | null)[];
    readonly useFreeRefresh: boolean;
}

function prepareRefresh(
    match: MatchState,
    player: PlayerIndex,
    reason: RefreshReason,
    extra: readonly RefreshRequirement[] = [],
): RefreshPlan | null {
    const self = match.players[player];
    const definition = match.definition.shop;
    if (!self || self.eliminatedRound !== null || !definition) {
        return null;
    }
    const { shop } = self;
    if (reason === "SPECIAL" && shop.specialRefreshes <= 0) {
        return null;
    }
    const useFreeRefresh = reason === "MANUAL" && shop.freeRefreshes > 0 && shop.refreshPrice > 0;
    const price = reason === "MANUAL" && !useFreeRefresh ? shop.refreshPrice : 0;
    if (!Number.isSafeInteger(price) || price < 0 || price > self.funds) {
        return null;
    }

    const automatic = reason === "ROUND" || reason === "OPENING";
    const retained: Offer[] = [];
    const empty: StockSlot[] = [];
    const slots = slotTypes(definition, shop.level).map((type, slot) => {
        const offer = shop.slots[slot];
        if (offer?.frozen && (automatic || definition.retainFrozenOnRefresh)) {
            retained.push(offer);
            return automatic ? { ...offer, frozen: false } : offer;
        }
        empty.push({ slot, type });
        return null;
    });
    const context = { player, reason, level: shop.level, retained, price, free: price === 0 };
    const requirements = [...extra, ...refreshRequirements(match, context)];
    const stock = planStock(self, definition, empty, requirements, automatic);
    return stock && { context, stock, slots, useFreeRefresh };
}

function commitRefresh(match: MatchState, plan: RefreshPlan): MatchState {
    const { context, stock, useFreeRefresh } = plan;
    const { player, reason, price } = context;
    const { shop, rngState, roundStats } = match.players[player]!;
    const result = stock.draw(rngState, shop.nextOfferId);
    const slots = plan.slots.slice();
    for (const [slot, offer] of result.offers) {
        slots[slot] = offer;
    }

    const manual = reason === "MANUAL" || reason === "SPECIAL";
    const automatic = reason === "OPENING" || reason === "ROUND";
    const manualRefreshes = roundStats.manualRefreshes + Number(manual);
    const next = updatePlayer(spend(match, player, price), player, (self) => ({
        ...self,
        rngState: result.rngState,
        shop: {
            ...consumeBenefits(shop, stock.benefits),
            slots,
            nextOfferId: result.nextOfferId,
            freeRefreshes: shop.freeRefreshes - Number(useFreeRefresh),
            specialRefreshes: shop.specialRefreshes - Number(reason === "SPECIAL"),
        },
        roundStats: {
            ...self.roundStats,
            refreshes: roundStats.refreshes + Number(!automatic),
            manualRefreshes,
        },
    }));
    return notifyRefresh(next, {
        ...context,
        offers: [...result.offers.values()],
        manualNumber: manual ? manualRefreshes : null,
    });
}

function manualRefresh(match: MatchState, player: PlayerIndex, reason: string) {
    const self = editablePlayer(match, player);
    if (!self || (reason !== "MANUAL" && reason !== "SPECIAL")) {
        return null;
    }
    const plan = prepareRefresh(match, player, reason);
    if (!plan) {
        return null;
    }
    const quote: RefreshQuote = {
        round: match.round,
        level: self.shop.level,
        nextOfferId: self.shop.nextOfferId,
        reason,
        price: plan.context.price,
        useFreeRefresh: plan.useFreeRefresh,
        retained: plan.context.retained.map((offer) => offer.id),
        benefits: plan.stock.benefits,
    };
    return { quote, plan };
}

export function quoteRefresh(
    match: MatchState,
    player: PlayerIndex,
    reason: RefreshQuote["reason"] = "MANUAL",
): RefreshQuote | null {
    return manualRefresh(match, player, reason)?.quote ?? null;
}

export function refreshShop(
    match: MatchState,
    player: PlayerIndex,
    quote: RefreshQuote,
): MatchState {
    const resolved = manualRefresh(match, player, quote.reason);
    if (!resolved) {
        return match;
    }
    const { quote: current, plan } = resolved;
    if (
        current.round !== quote.round ||
        current.level !== quote.level ||
        current.nextOfferId !== quote.nextOfferId ||
        current.price !== quote.price ||
        current.useFreeRefresh !== quote.useFreeRefresh ||
        !sameIdentifiers(current.benefits, quote.benefits) ||
        !sameIdentifiers(current.retained, quote.retained)
    ) {
        return match;
    }
    return commitRefresh(match, plan);
}

export function canRefreshByCommand(
    match: MatchState,
    player: PlayerIndex,
    requirements: readonly RefreshRequirement[] = [],
): boolean {
    return prepareRefresh(match, player, "COMMAND", requirements) !== null;
}

export function refreshByCommand(
    match: MatchState,
    player: PlayerIndex,
    requirements: readonly RefreshRequirement[] = [],
): MatchState {
    const plan = prepareRefresh(match, player, "COMMAND", requirements);
    return plan ? commitRefresh(match, plan) : match;
}

export function replenish(match: MatchState, player: PlayerIndex): MatchState {
    const definition = match.definition.shop;
    const self = match.players[player];
    if (!definition || !self || self.eliminatedRound !== null) {
        return match;
    }
    if (match.round > 1) {
        match = discountUpgrade(match, player, definition.upgradeDiscount ?? 1);
    }
    const plan = prepareRefresh(match, player, match.round === 1 ? "OPENING" : "ROUND");
    if (!plan) {
        throw new RangeError("shop cannot be replenished with the configured pools");
    }
    return commitRefresh(match, plan);
}

import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { spend } from "../economy.js";
import { editablePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { notifyRefresh, refreshRequirements } from "../rules/shop.js";
import {
    sameIdentifiers,
    sameStock,
    snapshot,
    type Offer,
    type OfferId,
    type Product,
    type ShopSnapshot,
} from "./shop.js";
import type { RefreshRequirement, RefreshTerm, StockPlan } from "./requirements.js";
import { drawStock, planStock, type StockTarget } from "./stock.js";
import { discountUpgrade } from "./upgrade.js";

export type RefreshReason = "OPENING" | "ROUND" | "MANUAL" | "SPECIAL" | "RULE";

export interface RefreshContext {
    readonly player: PlayerIndex;
    readonly level: number;
    readonly reason: RefreshReason;
    readonly retained: readonly OfferId[];
    readonly price: number;
    readonly useFreeRefresh: boolean;
}

export interface ShopRefreshedContext extends RefreshContext {
    readonly offers: readonly Offer[];
    readonly manualNumber: number | null;
}

export interface RefreshQuote extends RefreshContext, ShopSnapshot {
    readonly reason: "MANUAL" | "SPECIAL";
    readonly round: number;
    readonly manualNumber: number;
    readonly terms: readonly RefreshTerm[];
}

export function grantRefreshes(
    match: MatchState,
    player: PlayerIndex,
    count: number,
    kind: "FREE" | "SPECIAL",
): MatchState {
    assertNonnegativeSafeInteger(count, "refresh count");
    assert(["FREE", "SPECIAL"].includes(kind), "invalid refresh grant", RangeError);

    if (count === 0) {
        return match;
    }

    const key = kind === "SPECIAL" ? "specialRefreshes" : "freeRefreshes";

    const self = match.players[player]!;
    const total = self.shop[key] + count;
    assertNonnegativeSafeInteger(total, "refresh balance");

    return replaceIn(match, ["players", player, "shop", key], total);
}

interface RefreshPlan {
    readonly context: RefreshContext;
    readonly stock: StockPlan;
}

function prepareRefresh(
    match: MatchState,
    player: PlayerIndex,
    reason: RefreshReason,
    extra: readonly RefreshRequirement[],
): RefreshPlan | null {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return null;
    }

    const { shop } = self;
    const { definition } = shop;
    if (reason === "SPECIAL" && shop.specialRefreshes <= 0) {
        return null;
    }

    const useFreeRefresh =
        reason === "MANUAL" && shop.freeRefreshes > 0 && definition.refreshPrice > 0;
    const price = reason === "MANUAL" && !useFreeRefresh ? definition.refreshPrice : 0;
    if (price > self.funds) {
        return null;
    }

    const automatic = reason === "ROUND" || reason === "OPENING";
    const retained: OfferId[] = [];
    const empty: StockTarget[] = [];

    function clearRow<P extends Product>(type: P["type"], row: readonly (Offer<P> | null)[]) {
        return row.map((offer, index) => {
            if (offer?.frozen && (automatic || definition.retainFrozenOnRefresh)) {
                retained.push(offer.id);

                return automatic ? { ...offer, frozen: false } : offer;
            }

            empty.push({ type, index });

            return null;
        });
    }

    const operators = clearRow("OPERATOR", shop.operators);
    const equipment = clearRow("EQUIPMENT", shop.equipment);
    const context = { player, reason, level: shop.level, retained, price, useFreeRefresh };
    const requirements = [...extra, ...refreshRequirements(match, context)];
    const stock = planStock(
        match,
        player,
        { ...shop, operators, equipment },
        empty,
        requirements,
        automatic,
    );

    return stock && { context, stock };
}

function commitRefresh(match: MatchState, plan: RefreshPlan): MatchState {
    const { context, stock } = plan;
    const { player, reason, price, useFreeRefresh } = context;
    const {
        state,
        value: { shop, offers },
    } = drawStock(match, player, stock);
    const paid = spend(state, player, price);
    const self = paid.players[player]!;
    const { roundStats } = self;
    const manual = reason === "MANUAL" || reason === "SPECIAL";
    const automatic = reason === "OPENING" || reason === "ROUND";
    const manualRefreshes = roundStats.manualRefreshes + Number(manual);
    const next = replaceIn(paid, ["players", player], {
        ...self,
        shop: {
            ...shop,
            freeRefreshes: shop.freeRefreshes - Number(useFreeRefresh),
            specialRefreshes: shop.specialRefreshes - Number(reason === "SPECIAL"),
        },
        roundStats: {
            ...roundStats,
            refreshes: roundStats.refreshes + Number(!automatic),
            manualRefreshes,
        },
    });

    return notifyRefresh(next, {
        ...context,
        offers,
        manualNumber: manual ? manualRefreshes : null,
    });
}

function manualRefresh(match: MatchState, player: PlayerIndex, reason: string) {
    const self = editablePlayer(match, player);
    if (!self || (reason !== "MANUAL" && reason !== "SPECIAL")) {
        return null;
    }

    const plan = prepareRefresh(match, player, reason, []);
    if (!plan) {
        return null;
    }

    const quote: RefreshQuote = {
        ...plan.context,
        reason,
        round: match.round,
        manualNumber: self.roundStats.manualRefreshes + 1,
        ...snapshot(self.shop),
        terms: plan.stock.terms,
    };

    return { quote, plan };
}

export function quoteRefresh(
    match: MatchState,
    player: PlayerIndex,
    reason: RefreshQuote["reason"],
): RefreshQuote | null {
    return manualRefresh(match, player, reason)?.quote ?? null;
}

function sameTerms(current: readonly RefreshTerm[], quoted: readonly RefreshTerm[]): boolean {
    return (
        Array.isArray(quoted) &&
        current.length === quoted.length &&
        quoted.every((expected: RefreshTerm, index) => {
            const term = current[index];
            if (term?.id !== expected.id || expected.benefit !== term.benefit) {
                return false;
            }
            switch (term.type) {
                case "FILTER":
                    return expected.type === "FILTER";

                case "PREFER":
                    return expected.type === "PREFER" && term.count === expected.count;

                case "GUARANTEE":
                    return (
                        expected.type === "GUARANTEE" &&
                        term.count === expected.count &&
                        term.allowNextTier === expected.allowNextTier
                    );
            }
        })
    );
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
        current.player !== quote.player ||
        current.manualNumber !== quote.manualNumber ||
        !sameStock(current, quote) ||
        current.price !== quote.price ||
        current.useFreeRefresh !== quote.useFreeRefresh ||
        !sameTerms(current.terms, quote.terms) ||
        !sameIdentifiers(current.retained, quote.retained)
    ) {
        return match;
    }

    return commitRefresh(match, plan);
}

export function canRefreshByRule(
    match: MatchState,
    player: PlayerIndex,
    requirements: readonly RefreshRequirement[],
): boolean {
    return prepareRefresh(match, player, "RULE", requirements) !== null;
}

export function refreshByRule(
    match: MatchState,
    player: PlayerIndex,
    requirements: readonly RefreshRequirement[],
): MatchState | null {
    const plan = prepareRefresh(match, player, "RULE", requirements);

    return plan ? commitRefresh(match, plan) : null;
}

export function replenish(match: MatchState, player: PlayerIndex): MatchState {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return match;
    }
    if (match.round > 1) {
        match = discountUpgrade(match, player, self.shop.definition.upgradeDiscount);
    }

    const plan = prepareRefresh(match, player, match.round === 1 ? "OPENING" : "ROUND", []);
    if (!plan) {
        throw new RangeError("shop cannot be replenished with the configured pools");
    }

    return commitRefresh(match, plan);
}

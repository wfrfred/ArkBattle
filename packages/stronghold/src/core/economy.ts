import * as entries from "arkbattle/core/common/collection/entries.js";
import { resolve, type Contribution } from "arkbattle/core/common/contribution.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { activePlayers, type MatchState } from "./match.js";
import type { Ref } from "./common/ref.js";
import type { PlayerState } from "./player.js";

export interface Income {
    readonly source: string;
    readonly amount: number;
}

export type IncomeAdjustment = (match: MatchState, context: IncomeContext) => number;

export interface State {
    readonly income: readonly Contribution<IncomeAdjustment>[];
    readonly funds: number;
    readonly totalSpent: number;
    readonly nextRoundIncome: readonly Income[];
}

export function initialize(): State {
    return { income: [], funds: 0, totalSpent: 0, nextRoundIncome: [] };
}

export function setIncomeContribution(
    self: PlayerState,
    entry: Contribution<IncomeAdjustment>,
): PlayerState {
    return replaceIn(self, ["economy", "income"], entries.set(self.economy.income, entry));
}

export function removeIncomeContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["economy", "income"], entries.remove(self.economy.income, id));
}

export function credit(match: MatchState, player: Ref<PlayerState>, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "income");
    const self = player.get(match)!;
    if (amount === 0) {
        return match;
    }

    const funds = self.economy.funds + amount;
    assertNonnegativeSafeInteger(funds, "balance");

    return replaceIn(match, ["players", player.index, "economy", "funds"], funds);
}

export function spend(match: MatchState, player: Ref<PlayerState>, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "payment");
    const self = player.get(match)!;
    if (amount === 0) {
        return match;
    }
    if (amount > self.economy.funds) {
        throw new RangeError("payment exceeds available funds");
    }

    const totalSpent = self.economy.totalSpent + amount;
    assertNonnegativeSafeInteger(totalSpent, "total expenditure");

    return replaceIn(match, ["players", player.index], {
        ...self,
        economy: { ...self.economy, funds: self.economy.funds - amount, totalSpent },
        roundStats: { ...self.roundStats, spent: self.roundStats.spent + amount },
    });
}

export function scheduleIncome(
    match: MatchState,
    player: Ref<PlayerState>,
    income: Income,
): MatchState {
    assertNonnegativeSafeInteger(income.amount, "scheduled income");
    const self = player.get(match)!;
    if (income.amount === 0) {
        return match;
    }

    return replaceIn(
        match,
        ["players", player.index, "economy", "nextRoundIncome"],
        [...self.economy.nextRoundIncome, income],
    );
}

export interface IncomeContext {
    readonly player: Ref<PlayerState>;
    readonly balance: number;
    readonly base: number;
}

function resolveIncome(match: MatchState, player: Ref<PlayerState>): number {
    const self = player.get(match)!;
    const context = {
        player,
        balance: self.economy.funds,
        base: match.definition.rounds[match.round - 1]!.income,
    };
    let base = context.base;

    for (const adjust of resolve(self.economy.income)) {
        base = adjust(match, { ...context, base });
    }

    assertNonnegativeSafeInteger(base, "base income");
    const funds = self.economy.nextRoundIncome.reduce((sum, item) => sum + item.amount, base);
    assertNonnegativeSafeInteger(funds, "round income");

    return funds;
}

export function settleIncome(match: MatchState): MatchState {
    const players = match.players.slice();

    for (const player of activePlayers(match)) {
        const self = player.get(match)!;
        players[player.index] = {
            ...self,
            economy: { ...self.economy, funds: resolveIncome(match, player), nextRoundIncome: [] },
        };
    }

    return replaceIn(match, ["players"], players);
}

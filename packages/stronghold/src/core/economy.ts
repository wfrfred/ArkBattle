import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { activePlayers, replacePlayer, requirePlayer, type MatchState } from "./match.js";
import type { Income, PlayerIndex } from "./player.js";

export function credit(match: MatchState, player: PlayerIndex, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "income");
    const self = requirePlayer(match, player);
    if (amount === 0) {
        return match;
    }

    const funds = self.funds + amount;
    assertNonnegativeSafeInteger(funds, "balance");

    return replacePlayer(match, player, { ...self, funds });
}

export function spend(match: MatchState, player: PlayerIndex, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "payment");
    const self = requirePlayer(match, player);
    if (amount === 0) {
        return match;
    }
    if (amount > self.funds) {
        throw new RangeError("payment exceeds available funds");
    }

    const totalSpent = self.totalSpent + amount;
    assertNonnegativeSafeInteger(totalSpent, "total expenditure");

    return replacePlayer(match, player, {
        ...self,
        funds: self.funds - amount,
        totalSpent,
        roundStats: { ...self.roundStats, spent: self.roundStats.spent + amount },
    });
}

export function scheduleIncome(match: MatchState, player: PlayerIndex, income: Income): MatchState {
    assertNonnegativeSafeInteger(income.amount, "scheduled income");
    const self = requirePlayer(match, player);
    if (income.amount === 0) {
        return match;
    }

    return replacePlayer(match, player, {
        ...self,
        nextRoundIncome: [...self.nextRoundIncome, income],
    });
}

export interface IncomeContext {
    readonly player: PlayerIndex;
    readonly balance: number;
    readonly base: number;
}

function resolveIncome(match: MatchState, player: PlayerIndex): number {
    const self = requirePlayer(match, player);
    const context = {
        player,
        balance: self.funds,
        base: match.definition.rounds[match.round - 1]!.income,
    };
    const base = self.strategy.definition.contributions?.income?.(match, context) ?? context.base;
    assertNonnegativeSafeInteger(base, "base income");
    const funds = self.nextRoundIncome.reduce((sum, item) => sum + item.amount, base);
    assertNonnegativeSafeInteger(funds, "round income");

    return funds;
}

export function settleIncome(match: MatchState): MatchState {
    const players = match.players.slice();

    for (const player of activePlayers(match)) {
        players[player] = {
            ...match.players[player]!,
            funds: resolveIncome(match, player),
            nextRoundIncome: [],
        };
    }

    return replaceIn(match, ["players"], players);
}

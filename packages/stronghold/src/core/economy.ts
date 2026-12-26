import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { updatePlayer, type MatchState } from "./match.js";
import type { Income, PlayerIndex } from "./player.js";

export function credit(match: MatchState, player: PlayerIndex, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "income");
    return amount === 0
        ? match
        : updatePlayer(match, player, (self) => ({ ...self, funds: self.funds + amount }));
}

export function spend(match: MatchState, player: PlayerIndex, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "payment");
    if (amount === 0 || match.players[player]!.funds < amount) {
        return match;
    }
    return updatePlayer(match, player, (self) => ({
        ...self,
        funds: self.funds - amount,
        totalSpent: self.totalSpent + amount,
        roundStats: { ...self.roundStats, spent: self.roundStats.spent + amount },
    }));
}

export function scheduleIncome(match: MatchState, player: PlayerIndex, income: Income): MatchState {
    assertNonnegativeSafeInteger(income.amount, "scheduled income");
    return updatePlayer(match, player, (self) => ({
        ...self,
        nextRoundIncome: [...self.nextRoundIncome, income],
    }));
}

export interface IncomeContext {
    readonly player: PlayerIndex;
    readonly balance: number;
    readonly base: number;
}

export function resolveIncome(match: MatchState, player: PlayerIndex): number {
    const self = match.players[player]!;
    const context = {
        player,
        balance: self.funds,
        base: match.definition.rounds[match.round - 1]!.income ?? 0,
    };
    const base = self.strategy.definition.contributions?.income?.(match, context) ?? context.base;
    return self.nextRoundIncome.reduce((sum, item) => sum + item.amount, base);
}

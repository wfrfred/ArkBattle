import * as entries from "arkbattle/core/common/collection/entries.js";
import { resolve, type Contribution } from "arkbattle/core/common/contribution.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { activePlayers, type MatchState } from "./match.js";
import type { Ref } from "./ref.js";
import type { PlayerState } from "./player.js";

export type IncomeInput =
    number | ((match: MatchState, player: Ref<PlayerState>, base: number) => number);

export interface State {
    readonly funds: number;
    readonly totalSpent: number;
    readonly roundSpent: number;
    readonly income: readonly Contribution<IncomeInput>[];
}

export function initialize(): State {
    return { funds: 0, totalSpent: 0, roundSpent: 0, income: [] };
}

export function resetRound(self: State): State {
    return replaceIn(self, ["roundSpent"], 0);
}

export function setIncomeContribution(
    self: PlayerState,
    entry: Contribution<IncomeInput>,
): PlayerState {
    return replaceIn(self, ["economy", "income"], entries.set(self.economy.income, entry));
}

export function removeIncomeContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["economy", "income"], entries.remove(self.economy.income, id));
}

export function credit(match: MatchState, player: Ref<PlayerState>, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "income");

    if (amount === 0) {
        return match;
    }

    const funds = player.get(match)!.economy.funds + amount;

    return replaceIn(match, ["players", player.index, "economy", "funds"], funds);
}

export function spend(match: MatchState, player: Ref<PlayerState>, amount: number): MatchState {
    assertNonnegativeSafeInteger(amount, "payment");

    if (amount === 0) {
        return match;
    }

    const { economy } = player.get(match)!;
    if (amount > economy.funds) {
        throw new RangeError("payment exceeds available funds");
    }

    return replaceIn(match, ["players", player.index, "economy"], {
        ...economy,
        funds: economy.funds - amount,
        totalSpent: economy.totalSpent + amount,
        roundSpent: economy.roundSpent + amount,
    });
}

function resolveIncome(match: MatchState, player: Ref<PlayerState>): number {
    const base = match.definition.rounds[match.round - 1]!.income;
    let income = base;

    for (const input of resolve(player.get(match)!.economy.income)) {
        income += typeof input === "number" ? input : input(match, player, base);
    }

    assertNonnegativeSafeInteger(income, "round income");

    return income;
}

export function settleIncome(match: MatchState): MatchState {
    let players: PlayerState[] | undefined;

    for (const player of activePlayers(match)) {
        const self = player.get(match)!;
        const funds = resolveIncome(match, player);
        if (funds !== self.economy.funds) {
            players ??= match.players.slice();
            players[player.index] = { ...self, economy: { ...self.economy, funds } };
        }
    }

    return players ? { ...match, players } : match;
}

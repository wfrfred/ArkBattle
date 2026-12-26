import type { ChoiceOption, PersonalChoice } from "./decision.js";
import type { MatchState } from "./match.js";
import type { PlayerIndex } from "./player.js";

interface Budget {
    readonly funds: number;
    readonly bounties: ReadonlySet<string>;
}

interface Payment {
    readonly player: PlayerIndex;
    readonly price: number;
    readonly delivering: readonly ChoiceOption[];
}

function reserve(
    match: MatchState,
    budget: Budget,
    option: ChoiceOption,
    price: number,
): Budget | null {
    if (price > budget.funds) {
        return null;
    }
    const { result } = option;
    const funds = budget.funds - price;
    if (result.type === "BOUNTY") {
        const { id } = result.bounty;
        if (budget.bounties.has(id)) {
            return null;
        }
        return { funds, bounties: new Set(budget.bounties).add(id) };
    }
    if (
        result.type === "COOPERATION" &&
        !result.players.some((player) => match.players[player]?.eliminatedRound === null)
    ) {
        return null;
    }
    return { funds, bounties: budget.bounties };
}

function canCompletePersonal(
    match: MatchState,
    choices: readonly PersonalChoice[],
    budget: Budget,
): boolean {
    const groups = choices.map(({ remaining, options }) => ({
        remaining,
        options: [...options].sort((a, b) => a.price - b.price),
    }));

    function select(group: number, start: number, remaining: number, available: Budget): boolean {
        const current = groups[group];
        if (!current) {
            return true;
        }
        if (remaining === 0) {
            return select(group + 1, 0, groups[group + 1]?.remaining ?? 0, available);
        }
        for (let i = start; i <= current.options.length - remaining; i++) {
            const option = current.options[i]!;
            const next = reserve(match, available, option, option.price);
            if (!next) {
                continue;
            }
            if (select(group, i + 1, remaining - 1, next)) {
                return true;
            }
            // 余下选项只会更贵。没有占用悬赏资格的最低价选项已是最宽松的选择。
            if (option.result.type !== "BOUNTY") {
                return false;
            }
        }
        return false;
    }
    return select(0, 0, groups[0]?.remaining ?? 0, budget);
}

// 同一轮的两段整备共享资金与悬赏身份。只预留已知支出，不试跑奖励程序。
export function canCompleteSelections(match: MatchState, payment: Payment | null): boolean {
    const { phase } = match;
    if (phase.type !== "PREPARATION" && phase.type !== "SPECIAL_PREPARATION") {
        return true;
    }
    const selection = phase.type === "SPECIAL_PREPARATION" ? phase.selection : null;
    const queue = selection?.queue.slice(selection.currentIndex) ?? [];
    const budgets = new Map<PlayerIndex, Budget>();
    for (const [player, self] of match.players.entries()) {
        if (self.eliminatedRound !== null) {
            continue;
        }
        const charge = payment?.player === player ? payment : null;
        const funds = self.funds - (charge?.price ?? 0);
        if (funds < 0) {
            return false;
        }
        const bounties = new Set(
            phase.encounter.bounties?.filter((b) => b.player === player).map((b) => b.id),
        );
        const choices = self.choices.filter((choice) => choice.type === "CHOICE");
        const reserved = choices.flatMap((choice) =>
            choice.deliverTogether ? choice.selected : [],
        );
        let budget: Budget = { funds, bounties };
        for (const option of [...reserved, ...(charge?.delivering ?? [])]) {
            const next = reserve(match, budget, option, 0);
            if (!next) {
                return false;
            }
            budget = next;
        }
        if (!canCompletePersonal(match, choices, budget)) {
            return false;
        }
        budgets.set(player, budget);
    }

    function allocate(index: number, options: readonly ChoiceOption[]): boolean {
        const player = queue[index];
        if (player === undefined) {
            return true;
        }
        const budget = budgets.get(player)!;
        const choices = match.players[player]!.choices.filter((choice) => choice.type === "CHOICE");
        for (const option of options) {
            const next = reserve(match, budget, option, option.price);
            if (!next || !canCompletePersonal(match, choices, next)) {
                continue;
            }
            budgets.set(player, next);
            if (
                allocate(
                    index + 1,
                    options.filter((o) => o !== option),
                )
            ) {
                return true;
            }
            budgets.set(player, budget);
        }
        return false;
    }
    return allocate(0, selection?.options ?? []);
}

export function assertCompletable(match: MatchState): void {
    if (!canCompleteSelections(match, null)) {
        throw new RangeError("mandatory selections cannot be completed");
    }
}

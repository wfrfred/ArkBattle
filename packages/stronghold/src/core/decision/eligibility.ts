import { registeredProduct } from "../shop/shop.js";
import type { ChoiceOption, ChoiceResult, PersonalChoice, Reward } from "./decision.js";
import { bountyIds } from "../encounter.js";
import { activePlayers, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";

interface Budget {
    readonly player: PlayerIndex;
    readonly funds: number;
    readonly bounties: ReadonlySet<string>;
}

function reserve(match: MatchState, budget: Budget, option: ChoiceOption): Budget | null {
    const funds = budget.funds - option.price;
    const { result } = option;
    if (funds < 0 || !canDeliver(match, budget.player, result)) {
        return null;
    }

    const { bounties } = budget;
    if (result.type !== "BOUNTY") {
        return { ...budget, funds };
    }

    const { id } = result.bounty;

    return bounties.has(id) ? null : { ...budget, funds, bounties: new Set(bounties).add(id) };
}

function acceptsReward(match: MatchState, player: PlayerIndex, reward: Reward): boolean {
    switch (reward.type) {
        case "FUNDS":
            return true;

        case "EQUIPMENT":
            return reward.source === "GRANT" || registeredProduct(match, player, reward.definition);

        case "OPERATOR":
            return (
                (reward.form === "NORMAL" || reward.definition.golden !== null) &&
                registeredProduct(match, player, reward.definition)
            );
    }
}

export function canDeliver(match: MatchState, player: PlayerIndex, result: ChoiceResult): boolean {
    if (result.type === "REWARD") {
        return acceptsReward(match, player, result.reward);
    }
    if (result.type !== "COOPERATION") {
        return true;
    }

    const recipients = result.players.filter(
        (index) => match.players[index]?.eliminatedRound === null,
    );

    return (
        recipients.length > 0 &&
        recipients.every((index) => acceptsReward(match, index, result.reward))
    );
}

// 只预留本轮已经确定的费用和互斥资格，不预支奖励或试跑发放程序。
function canCompletePersonal(
    match: MatchState,
    choices: readonly PersonalChoice[],
    budget: Budget,
): boolean {
    const groups = choices.map(({ options, remaining }) => ({
        options: [...options].sort((a, b) => a.price - b.price),
        remaining,
    }));

    function select(index: number, available: Budget, first: number, picked: number): boolean {
        const group = groups[index];
        if (!group) {
            return true;
        }
        if (picked === group.remaining) {
            return select(index + 1, available, 0, 0);
        }

        const last = group.options.length - (group.remaining - picked);

        for (let i = first; i <= last; i++) {
            const option = group.options[i]!;
            const next = reserve(match, available, option);
            if (!next) {
                continue;
            }
            if (select(index, next, i + 1, picked + 1)) {
                return true;
            }
            // 其余选项只会更贵。选取不占用悬赏资格的最低价项已经保留了最多选择。
            if (option.result.type !== "BOUNTY") {
                return false;
            }
        }

        return false;
    }

    return select(0, budget, 0, 0);
}

function remainingBudget(match: MatchState, player: PlayerIndex, funds: number): Budget | null {
    const { phase } = match;
    if (phase.type !== "SPECIAL_PREPARATION" && phase.type !== "PREPARATION") {
        return null;
    }

    const bounties = new Set(bountyIds(phase.encounter, player));

    for (const choice of match.players[player]!.choices) {
        if (choice.type !== "CHOICE") {
            continue;
        }
        for (const result of choice.pending ?? []) {
            if (result.type === "BOUNTY") {
                if (bounties.has(result.bounty.id)) {
                    return null;
                }

                bounties.add(result.bounty.id);
            }
        }
    }

    return { player, funds, bounties };
}

export function canAffordChoices(match: MatchState, player: PlayerIndex, funds: number): boolean {
    const budget = remainingBudget(match, player, funds);

    return (
        !!budget &&
        canCompletePersonal(
            match,
            match.players[player]!.choices.filter((c) => c.type === "CHOICE"),
            budget,
        )
    );
}

export function canCompleteSelections(match: MatchState): boolean {
    const { phase } = match;
    if (phase.type !== "SPECIAL_PREPARATION" && phase.type !== "PREPARATION") {
        return true;
    }

    const selection = phase.type === "SPECIAL_PREPARATION" ? phase.selection : null;
    const budgets = new Map<PlayerIndex, Budget>();

    for (const player of activePlayers(match)) {
        const self = match.players[player]!;
        const budget = remainingBudget(match, player, self.funds);
        if (
            !budget ||
            !canCompletePersonal(
                match,
                self.choices.filter((c) => c.type === "CHOICE"),
                budget,
            )
        ) {
            return false;
        }

        budgets.set(player, budget);
    }
    if (!selection) {
        return true;
    }
    function allocate(queue: readonly PlayerIndex[], options: readonly ChoiceOption[]): boolean {
        const [player, ...others] = queue;
        if (player === undefined) {
            return true;
        }

        const budget = budgets.get(player)!;
        const choices = match.players[player]!.choices.filter((c) => c.type === "CHOICE");

        for (const option of options) {
            const next = reserve(match, budget, option);
            if (!next || !canCompletePersonal(match, choices, next)) {
                continue;
            }

            budgets.set(player, next);

            if (
                allocate(
                    others,
                    options.filter((o) => o !== option),
                )
            ) {
                return true;
            }

            budgets.set(player, budget);
        }

        return false;
    }

    return allocate(selection.queue, selection.options);
}

export function assertCompletable(match: MatchState): void {
    if (!canCompleteSelections(match)) {
        throw new RangeError("mandatory selections cannot be completed");
    }
}

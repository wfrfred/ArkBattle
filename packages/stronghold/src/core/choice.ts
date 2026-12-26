import { acquireChess } from "./chess/acquire.js";
import { replaceCommand } from "./command.js";
import { currentDecision, type ChoiceOption, type ChoiceResult, type Reward } from "./decision.js";
import { credit, spend } from "./economy.js";
import { acquireEquipment, confirmReplacement } from "./equipment/index.js";
import { activePlayers, updatePlayer, type MatchState } from "./match.js";
import type { PlayerIndex } from "./player.js";

export function grantReward(match: MatchState, player: PlayerIndex, reward: Reward): MatchState {
    switch (reward.type) {
        case "FUNDS":
            return credit(match, player, reward.amount);
        case "OPERATOR":
            return acquireChess(match, player, reward.definition);
        case "EQUIPMENT":
            return acquireEquipment(match, player, reward.definition);
    }
}

function available(match: MatchState, player: PlayerIndex, { result }: ChoiceOption): boolean {
    const { phase } = match;
    if (phase.type !== "PREPARATION" && phase.type !== "SPECIAL_PREPARATION") {
        return false;
    }
    if (result.type === "BOUNTY") {
        return !phase.encounter.bounties?.some(
            (b) => b.player === player && b.id === result.bounty.id,
        );
    }
    return (
        result.type !== "COOPERATION" ||
        result.players.some((index) => match.players[index]?.eliminatedRound === null)
    );
}

function deliver(match: MatchState, player: PlayerIndex, result: ChoiceResult): MatchState {
    switch (result.type) {
        case "REWARD":
            return grantReward(match, player, result.reward);
        case "COMMAND":
            return replaceCommand(match, player, result.command);
        case "BOUNTY": {
            const { phase } = match;
            if (phase.type !== "PREPARATION" && phase.type !== "SPECIAL_PREPARATION") {
                return match;
            }
            const bounties = [...(phase.encounter.bounties ?? []), { ...result.bounty, player }];
            return { ...match, phase: { ...phase, encounter: { ...phase.encounter, bounties } } };
        }
        case "COOPERATION": {
            for (const recipient of new Set(result.players)) {
                if (match.players[recipient]?.eliminatedRound === null) {
                    match = grantReward(match, recipient, result.reward);
                }
            }
            return match;
        }
    }
}

function affordable(
    match: MatchState,
    player: PlayerIndex,
    selected: readonly ChoiceOption[],
    options: readonly ChoiceOption[],
    remaining: number,
    price: number,
): boolean {
    const funds = match.players[player]!.funds;
    if (price > funds) {
        return false;
    }
    const bounties = new Set<string>();
    for (const { result } of selected) {
        if (result.type === "BOUNTY") {
            if (bounties.has(result.bounty.id)) {
                return false;
            }
            bounties.add(result.bounty.id);
        }
    }
    if (!remaining) {
        return true;
    }
    // 同一悬赏可有多个报价，余下选择至多能使用最低价的那份。
    for (const candidate of [...options].sort((a, b) => a.price - b.price)) {
        if (!available(match, player, candidate)) {
            continue;
        }
        const { result } = candidate;
        if (result.type === "BOUNTY") {
            if (bounties.has(result.bounty.id)) {
                continue;
            }
            bounties.add(result.bounty.id);
        }
        price += candidate.price;
        if (--remaining === 0) {
            return price <= funds;
        }
    }
    return false;
}

export function confirmChoice(
    match: MatchState,
    player: PlayerIndex,
    id: number,
    optionId: string,
): MatchState {
    const choice = currentDecision(match, player);
    if (
        choice?.type !== "CHOICE" ||
        choice.id !== id ||
        (match.phase.type === "PREPARATION" && match.phase.ready.has(player))
    ) {
        return match;
    }
    const option = choice.options.find((item) => item.id === optionId);
    if (!option || !available(match, player, option)) {
        return match;
    }
    const remaining = choice.remaining - 1;
    const options = choice.options.filter((item) => item !== option);
    const selected = [...choice.selected, option];
    if (!affordable(match, player, selected, options, remaining, option.price)) {
        return match;
    }
    match = updatePlayer(spend(match, player, option.price), player, (self) => ({
        ...self,
        choices: self.choices.flatMap((item) =>
            item !== choice
                ? [item]
                : remaining
                  ? [{ ...choice, options, remaining, selected }]
                  : [],
        ),
    }));
    if (!choice.deliverTogether) {
        return deliver(match, player, option.result);
    }
    if (!remaining) {
        for (const item of selected) {
            match = deliver(match, player, item.result);
        }
    }
    return match;
}

export function selectShared(
    match: MatchState,
    player: PlayerIndex,
    id: string,
    optionId: string,
): MatchState {
    const { phase } = match;
    if (phase.type !== "SPECIAL_PREPARATION" || phase.selection?.id !== id) {
        return match;
    }
    const { selection, encounter } = phase;
    const self = match.players[player];
    if (
        selection.queue[selection.currentIndex] !== player ||
        self?.eliminatedRound !== null ||
        currentDecision(match, player)
    ) {
        return match;
    }
    const previous = selection.queue[selection.currentIndex - 1];
    if (
        selection.waitForPersonalChoice &&
        previous !== undefined &&
        currentDecision(match, previous)
    ) {
        return match;
    }
    const option = selection.options.find((item) => item.id === optionId);
    if (!option || !available(match, player, option) || option.price > self.funds) {
        return match;
    }
    const currentIndex = selection.currentIndex + 1;
    const selections = [
        ...(encounter.selections ?? []),
        { player, selection: id, option: option.id },
    ];
    const next =
        currentIndex === selection.queue.length
            ? null
            : {
                  ...selection,
                  currentIndex,
                  options: selection.options.filter((item) => item !== option),
              };
    match = {
        ...match,
        phase: { ...phase, selection: next, encounter: { ...encounter, selections } },
    };
    return deliver(spend(match, player, option.price), player, option.result);
}

function chooseFirst(
    match: MatchState,
    options: readonly ChoiceOption[],
    choose: (id: string) => MatchState,
): MatchState {
    for (const option of options) {
        const next = choose(option.id);
        if (next !== match) {
            return next;
        }
    }
    throw new RangeError("a mandatory selection has no legal answer");
}

export function resolvePending(match: MatchState): MatchState {
    const players = activePlayers(match);
    for (;;) {
        const player = players.find((index) => currentDecision(match, index) !== undefined);
        if (player !== undefined) {
            const choice = currentDecision(match, player)!;
            const next =
                choice.type === "REPLACEMENT"
                    ? confirmReplacement(match, player, choice.id, false)
                    : chooseFirst(match, choice.options, (id) =>
                          confirmChoice(match, player, choice.id, id),
                      );
            if (next === match) {
                throw new RangeError("a pending decision cannot be resolved");
            }
            match = next;
            continue;
        }
        if (match.phase.type !== "SPECIAL_PREPARATION" || !match.phase.selection) {
            return match;
        }
        const { id, options, queue, currentIndex } = match.phase.selection;
        match = chooseFirst(match, options, (option) =>
            selectShared(match, queue[currentIndex]!, id, option),
        );
    }
}

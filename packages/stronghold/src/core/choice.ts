import { acquireChess } from "./chess/acquire.js";
import { replaceCommand } from "./command.js";
import {
    currentDecision,
    type ChoiceId,
    type ChoiceOption,
    type ChoiceResult,
    type PersonalChoice,
    type Reward,
} from "./decision.js";
import { credit, spend } from "./economy.js";
import { acquireEquipment } from "./equipment/index.js";
import { activePlayers, updatePlayer, type MatchState } from "./match.js";
import { canCompleteSelections } from "./selection.js";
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

export function confirmChoice(
    match: MatchState,
    player: PlayerIndex,
    id: ChoiceId,
    optionId: string,
): MatchState {
    const choice = currentDecision(match, player);
    if (
        choice?.type !== "CHOICE" ||
        choice.id !== id ||
        (match.phase.type === "PREPARATION" &&
            (match.phase.closing || match.phase.ready.has(player)))
    ) {
        return match;
    }
    return choose(match, player, choice, optionId);
}

function choose(
    match: MatchState,
    player: PlayerIndex,
    choice: PersonalChoice,
    optionId: string,
): MatchState {
    const option = choice.options.find((item) => item.id === optionId);
    if (!option) {
        return match;
    }
    const remaining = choice.remaining - 1;
    const options = choice.options.filter((item) => item !== option);
    const selected = [...choice.selected, option];
    const consumed = updatePlayer(match, player, (self) => {
        const choices = self.choices.flatMap((item) => {
            if (item !== choice) {
                return [item];
            }
            return remaining ? [{ ...choice, options, remaining, selected }] : [];
        });
        return { ...self, choices };
    });
    let delivering = [option];
    if (choice.deliverTogether) {
        delivering = remaining ? [] : selected;
    }
    return settleChoice(match, consumed, player, option.price, delivering);
}

function settleChoice(
    original: MatchState,
    consumed: MatchState,
    player: PlayerIndex,
    price: number,
    delivering: readonly ChoiceOption[],
): MatchState {
    if (!canCompleteSelections(consumed, { player, price, delivering })) {
        return original;
    }
    let match = spend(consumed, player, price);
    for (const item of delivering) {
        match = deliver(match, player, item.result);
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
    if (!option) {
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
    const consumed = {
        ...match,
        phase: { ...phase, selection: next, encounter: { ...encounter, selections } },
    };
    return settleChoice(match, consumed, player, option.price, [option]);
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
                    ? updatePlayer(match, player, (self) => ({
                          ...self,
                          choices: self.choices.filter((item) => item !== choice),
                      }))
                    : chooseFirst(match, choice.options, (id) => choose(match, player, choice, id));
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

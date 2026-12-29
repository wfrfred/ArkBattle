import type { Ref } from "../ref.js";
import { isOperator } from "../chess/chess.js";
import { storeAcquiredChess } from "../chess/acquire.js";
import { replaceCommand } from "../command.js";
import {
    consumeDecision,
    currentDecision,
    type ChoiceId,
    type ChoiceOption,
    type ChoiceResult,
    type PersonalChoice,
    type Reward,
} from "./decision.js";
import { credit, spend } from "../economy.js";
import { addEnemies, bountyIds } from "../encounter.js";
import { storeAcquiredEquipment } from "../equipment/acquire.js";
import { invokeAll, type Invocation } from "../hook.js";
import { activePlayers, type MatchState } from "../match.js";
import type { EncounterEnemy } from "../phase.js";
import type { PlayerState } from "../player.js";
import { canCompleteSelections, canDeliver } from "./eligibility.js";

function storeReward(
    match: MatchState,
    player: Ref<PlayerState>,
    reward: Reward,
    pending: Invocation[],
): MatchState {
    if ("type" in reward) {
        return credit(match, player, reward.amount);
    }

    const acquired = isOperator(reward)
        ? storeAcquiredChess(match, player, reward)
        : storeAcquiredEquipment(match, player, reward, reward.source);
    pending.push(acquired.value);

    return acquired.state;
}

function settleChoice(
    match: MatchState,
    player: Ref<PlayerState>,
    price: number,
    results: readonly ChoiceResult[],
): MatchState | null {
    const { phase } = match;
    if (
        (phase.type !== "PREPARATION" && phase.type !== "SPECIAL_PREPARATION") ||
        player.get(match)!.economy.funds < price
    ) {
        return null;
    }

    // 所有已选悬赏先占用资格，首件奖励重入时才能看见同批后续悬赏。
    const additions: EncounterEnemy[] = [];
    const claimed = bountyIds(phase.encounter, player.index);

    for (const result of results) {
        if (!canDeliver(match, result)) {
            return null;
        }
        if (result.type === "BOUNTY") {
            if (claimed.has(result.bounty.id)) {
                return null;
            }

            claimed.add(result.bounty.id);
            additions.push({
                enemy: result.enemy,
                bounty: { ...result.bounty, player: player.index },
            });
        }
    }

    if (additions.length) {
        const encounter = addEnemies(phase.encounter, player.index, additions);
        match = { ...match, phase: { ...phase, encounter } };
    }

    match = spend(match, player, price);

    if (!canCompleteSelections(match)) {
        return null;
    }

    // 同批持有物全部入库后，首个获得或合成回调才能按最终占用抽选。
    const pending: Invocation[] = [];

    for (const result of results) {
        switch (result.type) {
            case "BOUNTY":
                break;

            case "REWARD":
                match = storeReward(match, player, result.reward, pending);
                break;

            case "COMMAND":
                match = replaceCommand(match, player, result.command);
                break;

            case "COOPERATION":
                for (const index of result.players) {
                    const recipient = match.players[index];
                    if (recipient?.eliminatedRound === null) {
                        match = storeReward(match, recipient.ref, result.reward, pending);
                    }
                }

                break;
        }
    }

    match = invokeAll(match, pending);

    return canCompleteSelections(match) ? match : null;
}

export function confirmChoice(
    match: MatchState,
    player: Ref<PlayerState>,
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

    const option = choice.options.find((item) => item.id === optionId);

    return option ? choose(match, player, choice, option) : match;
}

function choose(
    match: MatchState,
    player: Ref<PlayerState>,
    choice: PersonalChoice,
    option: ChoiceOption,
): MatchState {
    const remaining = choice.remaining - 1;
    const defer = choice.pending !== null && remaining > 0;
    if (defer && !canDeliver(match, option.result)) {
        return match;
    }

    const rewards = choice.pending === null ? [option.result] : [...choice.pending, option.result];
    const next =
        remaining > 0
            ? {
                  ...choice,
                  remaining,
                  options: choice.options.filter((item) => item !== option),
                  pending: defer ? rewards : null,
              }
            : null;
    const consumed = consumeDecision(match, player, choice, next);

    return settleChoice(consumed, player, option.price, defer ? [] : rewards) ?? match;
}

export function selectShared(
    match: MatchState,
    player: Ref<PlayerState>,
    round: number,
    optionId: string,
): MatchState {
    const { phase } = match;
    if (round !== match.round || phase.type !== "SPECIAL_PREPARATION" || !phase.selection) {
        return match;
    }

    const { selection, encounter } = phase;
    if (selection.queue[0] !== player || currentDecision(match, player) || selection.waiting) {
        return match;
    }

    const option = selection.options.find((item) => item.id === optionId);
    if (!option) {
        return match;
    }

    const selections = [
        ...encounter.selections,
        { player: player.index, selection: selection.id, option: option.id },
    ];
    const next =
        selection.queue.length === 1
            ? null
            : {
                  ...selection,
                  queue: selection.queue.slice(1),
                  options: selection.options.filter((item) => item !== option),
                  waiting: null,
              };
    const consumed = {
        ...match,
        phase: { ...phase, selection: next, encounter: { ...encounter, selections } },
    };

    return settleChoice(consumed, player, option.price, [option.result]) ?? match;
}

function chooseFirst(
    match: MatchState,
    options: readonly ChoiceOption[],
    choose: (option: ChoiceOption) => MatchState,
): MatchState {
    for (const option of options) {
        const next = choose(option);
        if (next !== match) {
            return next;
        }
    }

    throw new RangeError("a mandatory selection has no legal answer");
}

export function resolvePending(match: MatchState): MatchState {
    const players = activePlayers(match);

    for (;;) {
        const player = players.find((candidate) => currentDecision(match, candidate) !== undefined);
        if (player !== undefined) {
            const choice = currentDecision(match, player)!;
            match =
                choice.type === "REPLACEMENT"
                    ? consumeDecision(match, player, choice, null)
                    : chooseFirst(match, choice.options, (option) =>
                          choose(match, player, choice, option),
                      );
            continue;
        }
        if (match.phase.type !== "SPECIAL_PREPARATION" || !match.phase.selection) {
            return match;
        }

        const { options, queue } = match.phase.selection;
        match = chooseFirst(match, options, (option) =>
            selectShared(match, queue[0]!, match.round, option.id),
        );
    }
}

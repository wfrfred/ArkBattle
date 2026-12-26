import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { CommandDefinition } from "./command.js";
import type { EquipmentReplacement } from "./equipment/index.js";
import { updatePlayer, type MatchState } from "./match.js";
import type { Bounty } from "./phase.js";
import type { PlayerIndex } from "./player.js";
import type { Product } from "./shop/index.js";

export type ChoiceId = number & { readonly choice: unique symbol };

export type Reward = Product | { readonly type: "FUNDS"; readonly amount: number };

export type ChoiceResult =
    | { readonly type: "REWARD"; readonly reward: Reward }
    | { readonly type: "COMMAND"; readonly command: CommandDefinition }
    | { readonly type: "BOUNTY"; readonly bounty: Omit<Bounty, "player"> }
    | {
          readonly type: "COOPERATION";
          readonly players: readonly PlayerIndex[];
          readonly reward: Reward;
      };

export interface ChoiceOption {
    readonly id: string;
    readonly price: number;
    readonly result: ChoiceResult;
}

export interface ChoiceInput {
    readonly source: string;
    readonly phase: "SPECIAL_PREPARATION" | "PREPARATION";
    readonly options: readonly ChoiceOption[];
    readonly remaining: number;
    readonly recruitment: boolean;
    readonly deliverTogether?: boolean;
}

export interface PersonalChoice extends ChoiceInput {
    readonly type: "CHOICE";
    readonly id: ChoiceId;
    readonly selected: readonly ChoiceOption[];
}

export type PersonalDecision = PersonalChoice | EquipmentReplacement;

export interface SharedSelection {
    readonly id: string;
    readonly options: readonly ChoiceOption[];
    readonly queue: readonly PlayerIndex[];
    readonly currentIndex: number;
    readonly waitForPersonalChoice?: boolean;
}

function copyReward(reward: Reward): Reward {
    switch (reward.type) {
        case "FUNDS":
            return { type: reward.type, amount: reward.amount };
        case "OPERATOR":
            return { type: reward.type, definition: reward.definition };
        case "EQUIPMENT":
            return { type: reward.type, definition: reward.definition };
    }
}

function copyResult(result: ChoiceResult): ChoiceResult {
    switch (result.type) {
        case "REWARD":
            return { type: result.type, reward: copyReward(result.reward) };
        case "COMMAND":
            return { type: result.type, command: result.command };
        case "BOUNTY": {
            const { id, enemy, condition, reward } = result.bounty;
            return { type: result.type, bounty: { id, enemy, condition, reward } };
        }
        case "COOPERATION":
            return {
                type: result.type,
                players: [...result.players],
                reward: copyReward(result.reward),
            };
    }
}

export function choiceOptions(
    options: readonly ChoiceOption[],
    count: number,
): readonly ChoiceOption[] {
    if (
        !Number.isSafeInteger(count) ||
        count < 1 ||
        count > options.length ||
        new Set(options.map((option) => option.id)).size !== options.length
    ) {
        throw new RangeError("a selection requires enough distinct options");
    }
    return options.map(({ id, price, result }) => {
        assertNonnegativeSafeInteger(price, "option price");
        return { id, price, result: copyResult(result) };
    });
}

export function offerChoice(
    match: MatchState,
    player: PlayerIndex,
    input: ChoiceInput,
): MatchState {
    if (
        match.players[player]?.eliminatedRound !== null ||
        match.phase.type === "FINISHED" ||
        (input.phase === "SPECIAL_PREPARATION" && match.phase.type !== "SPECIAL_PREPARATION")
    ) {
        return match;
    }
    const options = choiceOptions(input.options, input.remaining);
    const { phase } = match;
    if (phase.type === "PREPARATION" && !phase.closing && phase.ready.has(player)) {
        const ready = new Set(phase.ready);
        ready.delete(player);
        match = { ...match, phase: { ...phase, ready } };
    }
    return updatePlayer(match, player, (self) => {
        const choice: PersonalChoice = {
            type: "CHOICE",
            source: input.source,
            phase: input.phase,
            remaining: input.remaining,
            recruitment: input.recruitment,
            deliverTogether: input.deliverTogether ?? false,
            options,
            id: self.nextChoiceId as ChoiceId,
            selected: [],
        };
        return { ...self, choices: [...self.choices, choice], nextChoiceId: self.nextChoiceId + 1 };
    });
}

export function currentDecision(
    match: MatchState,
    player: PlayerIndex,
): PersonalDecision | undefined {
    const self = match.players[player];
    if (!self || self.eliminatedRound !== null) {
        return undefined;
    }
    const { phase } = match;
    return self.choices.find((item) =>
        item.type === "REPLACEMENT" ? phase.type === "PREPARATION" : item.phase === phase.type,
    );
}

export function optionAvailable(
    match: MatchState,
    player: PlayerIndex,
    { result }: ChoiceOption,
): boolean {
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

export function canCompleteChoice(
    match: MatchState,
    player: PlayerIndex,
    { selected, options, remaining }: Pick<PersonalChoice, "selected" | "options" | "remaining">,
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
        if (!optionAvailable(match, player, candidate)) {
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

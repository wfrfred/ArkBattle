import type { Ref } from "../common/ref.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { CommandDefinition } from "../command.js";
import type { ChessDefinition, ChessFormKind } from "../chess/chess.js";
import type {
    EquipmentDefinition,
    EquipmentReplacement,
    EquipmentSource,
} from "../equipment/index.js";
import { activePlayer, type MatchState } from "../match.js";
import { validateEnemy } from "../encounter.js";
import type { BountyDefinition, MatchPhase } from "../phase.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { canCompleteSelections } from "./eligibility.js";

export type ChoiceId = number & { readonly choice: unique symbol };

export type ItemReward =
    | {
          readonly type: "OPERATOR";
          readonly definition: ChessDefinition;
          readonly form: ChessFormKind;
      }
    | {
          readonly type: "EQUIPMENT";
          readonly definition: EquipmentDefinition;
          readonly source: EquipmentSource;
      };

export type Reward = ItemReward | { readonly type: "FUNDS"; readonly amount: number };

export type ChoiceResult =
    | { readonly type: "REWARD"; readonly reward: Reward }
    | { readonly type: "COMMAND"; readonly command: CommandDefinition }
    | { readonly type: "BOUNTY"; readonly enemy: string; readonly bounty: BountyDefinition }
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
    readonly deliverTogether: boolean;
}

export interface PersonalChoice extends Omit<ChoiceInput, "deliverTogether"> {
    readonly type: "CHOICE";
    readonly id: ChoiceId;
    readonly pending: readonly ChoiceResult[] | null;
}

export type PersonalDecision = PersonalChoice | EquipmentReplacement;

export interface SharedSelectionInput {
    readonly id: string;
    readonly options: readonly ChoiceOption[];
    readonly queue: readonly PlayerIndex[];
    readonly waitForPersonalChoice: boolean;
}

export interface SharedSelection extends Omit<SharedSelectionInput, "queue"> {
    readonly queue: readonly Ref<PlayerState>[];
    readonly waiting: { readonly player: Ref<PlayerState>; readonly choice: ChoiceId } | null;
}

function copyReward(reward: Reward): Reward {
    switch (reward.type) {
        case "FUNDS":
            assertNonnegativeSafeInteger(reward.amount, "choice funds");

            return { type: reward.type, amount: reward.amount };

        case "OPERATOR":
            return { type: reward.type, definition: reward.definition, form: reward.form };

        case "EQUIPMENT":
            return { type: reward.type, definition: reward.definition, source: reward.source };
    }
}

function copyResult(result: ChoiceResult): ChoiceResult {
    switch (result.type) {
        case "REWARD":
            return { type: result.type, reward: copyReward(result.reward) };

        case "COMMAND":
            return { type: result.type, command: result.command };

        case "BOUNTY": {
            validateEnemy(result.enemy, result.bounty);
            const { id, condition, reward } = result.bounty;

            return { type: result.type, enemy: result.enemy, bounty: { id, condition, reward } };
        }

        case "COOPERATION":
            return {
                type: result.type,
                players: [...new Set(result.players)],
                reward: copyReward(result.reward),
            };
    }
}

function choiceOptions(options: readonly ChoiceOption[], count: number): readonly ChoiceOption[] {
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

export function startSelection(
    input: SharedSelectionInput | null,
    players: readonly PlayerState[],
): SharedSelection | null {
    if (!input) {
        return null;
    }
    if (
        !input.queue.length ||
        input.queue.some((index) => !Number.isSafeInteger(index) || !players[index])
    ) {
        throw new RangeError("invalid shared selection queue");
    }

    const queue = input.queue
        .filter((index) => players[index]!.eliminatedRound === null)
        .map((index) => players[index]!.ref);

    return queue.length
        ? {
              id: input.id,
              queue,
              options: choiceOptions(input.options, queue.length),
              waitForPersonalChoice: input.waitForPersonalChoice,
              waiting: null,
          }
        : null;
}

function canOffer(phase: MatchPhase, input: ChoiceInput): boolean {
    switch (phase.type) {
        case "SPECIAL_PREPARATION":
            return true;

        case "PREPARATION":
            return input.phase === "PREPARATION";

        case "BATTLE":
            // 战后尚未确定下轮资金、来敌和存活席位，只能登记不依赖这些条件的个人奖励。
            return (
                phase.settling &&
                input.phase === "PREPARATION" &&
                input.options.every(
                    ({ price, result }) =>
                        price === 0 && (result.type === "REWARD" || result.type === "COMMAND"),
                )
            );

        case "FINISHED":
            return false;
    }
}

export function offerChoice(
    match: MatchState,
    player: Ref<PlayerState>,
    input: ChoiceInput,
): MatchState {
    const self = player.get(match);
    if (self?.eliminatedRound !== null || !canOffer(match.phase, input)) {
        return match;
    }

    const options = choiceOptions(input.options, input.remaining);
    const original = match;
    const { phase } = match;
    if (phase.type === "PREPARATION" && !phase.closing && phase.ready.has(player)) {
        const ready = new Set(phase.ready);
        ready.delete(player);
        match = { ...match, phase: { ...phase, ready } };
    }

    const id = self.nextChoiceId as ChoiceId;
    if (
        phase.type === "SPECIAL_PREPARATION" &&
        input.phase === phase.type &&
        phase.selection?.waitForPersonalChoice &&
        phase.encounter.selections.at(-1)?.player === player.index
    ) {
        const selection = { ...phase.selection, waiting: { player, choice: id } };
        match = { ...match, phase: { ...phase, selection } };
    }

    const choice: PersonalChoice = {
        type: "CHOICE",
        source: input.source,
        phase: input.phase,
        remaining: input.remaining,
        recruitment: input.recruitment,
        options,
        id,
        pending: input.deliverTogether ? [] : null,
    };

    const next = replaceIn(match, ["players", player.index], {
        ...self,
        choices: [...self.choices, choice],
        nextChoiceId: self.nextChoiceId + 1,
    });

    return canCompleteSelections(next) ? next : original;
}

export function consumeDecision(
    match: MatchState,
    player: Ref<PlayerState>,
    decision: PersonalDecision,
    next: PersonalChoice | null,
): MatchState {
    const { phase } = match;
    if (phase.type === "SPECIAL_PREPARATION" && phase.selection && next === null) {
        const { waiting } = phase.selection;
        if (waiting?.player === player && waiting.choice === decision.id) {
            match = {
                ...match,
                phase: { ...phase, selection: { ...phase.selection, waiting: null } },
            };
        }
    }

    const self = player.get(match)!;
    const choices = self.choices.slice();
    const index = choices.findIndex((item) => item.id === decision.id);
    if (index < 0) {
        throw new RangeError("decision does not belong to the current player");
    }
    if (next === null) {
        choices.splice(index, 1);
    } else {
        choices[index] = next;
    }

    return replaceIn(match, ["players", player.index, "choices"], choices);
}

export function currentDecision(
    match: MatchState,
    player: Ref<PlayerState>,
): PersonalDecision | undefined {
    const self = activePlayer(match, player);
    if (!self) {
        return undefined;
    }

    const { phase } = match;

    return self.choices.find((item) =>
        item.type === "REPLACEMENT" ? phase.type === "PREPARATION" : item.phase === phase.type,
    );
}

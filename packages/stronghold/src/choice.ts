import { preparingPlayer, updatePlayer, type MatchState } from "./match.js";
import type { PlayerIndex, PlayerState } from "./player.js";

export interface ChoiceOption {
    readonly id: string;
    readonly price: number;
}

export interface PersonalChoiceOption extends ChoiceOption {
    readonly grant: (player: PlayerState) => PlayerState;
}

export interface PersonalChoice {
    readonly id: string;
    readonly options: readonly PersonalChoiceOption[];
    readonly remaining: number;
}

export interface SharedSelection {
    readonly id: string;
    readonly options: readonly ChoiceOption[];
    readonly queue: readonly PlayerIndex[];
    readonly currentIndex: number;
}

export function confirmChoice(
    match: MatchState,
    index: PlayerIndex,
    choiceId: string,
    optionId: string,
): MatchState {
    const choice = preparingPlayer(match, index)?.choices[0];
    if (!choice || choice.id !== choiceId) {
        return match;
    }
    const selected = choice.options.find((option) => option.id === optionId);
    if (!selected) {
        return match;
    }

    return updatePlayer(match, index, (player) => {
        const choices = player.choices.slice(1);
        if (choice.remaining > 1) {
            const options = choice.options.filter((option) => option !== selected);
            choices.unshift({ ...choice, options, remaining: choice.remaining - 1 });
        }
        return selected.grant({ ...player, choices });
    });
}

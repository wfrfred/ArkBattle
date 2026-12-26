import type { PlayerIndex } from "./player.js";

export interface ChoiceOption {
    readonly id: string;
    readonly price: number;
}

export interface PersonalChoice {
    readonly id: string;
    readonly options: readonly ChoiceOption[];
    readonly remaining: number;
}

export interface SharedSelection {
    readonly id: string;
    readonly options: readonly ChoiceOption[];
    readonly queue: readonly PlayerIndex[];
    readonly currentIndex: number;
}

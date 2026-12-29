import * as entries from "arkbattle/core/common/collection/entries.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import type { PlayerState } from "../player.js";
import { stateOf } from "./balance.js";
import type { Conversion, CountBonus, Covenant, CovenantState } from "./covenant.js";

function writeState(self: PlayerState, covenant: Covenant, state: CovenantState): PlayerState {
    return { ...self, covenants: new Map(self.covenants).set(covenant, state) };
}

export function setCountBonusContribution(
    self: PlayerState,
    covenant: Covenant,
    entry: Contribution<CountBonus>,
): PlayerState {
    const state = stateOf(self.covenants, covenant);
    const countBonus = entries.set(state.countBonus, entry);

    return countBonus === state.countBonus
        ? self
        : writeState(self, covenant, { ...state, countBonus });
}

export function removeCountBonusContribution(
    self: PlayerState,
    covenant: Covenant,
    id: string,
): PlayerState {
    const state = stateOf(self.covenants, covenant);
    const countBonus = entries.remove(state.countBonus, id);

    return countBonus === state.countBonus
        ? self
        : writeState(self, covenant, { ...state, countBonus });
}

export function setConversionContribution(
    self: PlayerState,
    covenant: Covenant,
    entry: Contribution<Conversion>,
): PlayerState {
    const state = stateOf(self.covenants, covenant);
    const conversion = entries.set(state.conversion, entry);

    return conversion === state.conversion
        ? self
        : writeState(self, covenant, { ...state, conversion });
}

export function removeConversionContribution(
    self: PlayerState,
    covenant: Covenant,
    id: string,
): PlayerState {
    const state = stateOf(self.covenants, covenant);
    const conversion = entries.remove(state.conversion, id);

    return conversion === state.conversion
        ? self
        : writeState(self, covenant, { ...state, conversion });
}

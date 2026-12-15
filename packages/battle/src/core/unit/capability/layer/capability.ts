import type { Change } from "../../change.js";
import { createRegistrationOperations } from "../../registration.js";
import type { Unit } from "../../unit.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import { assert } from "../../../common/assert.js";
import { resolveEntries, type Contribution } from "../../../common/contribution.js";

export type Type = "GROUND" | "AIR";

export interface Definition {
    readonly type: Type;
}

export interface State {
    readonly contributions: readonly Contribution<Type>[];
}

export interface Layer {
    readonly definition: { readonly layer: Definition };
    readonly layer: State;
}

export function hasLayer<U extends Unit>(unit: U): unit is U & Layer {
    return "layer" in unit && "layer" in unit.definition;
}

export function initialize<U extends Unit & Pick<Layer, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Layer> {
    return {
        state: battle,
        value: { ...unit, layer: { contributions: [] } },
    };
}

export function resolveContribution(self: Layer): Contribution<Type> | null {
    return resolveEntries(self.layer.contributions)[0] ?? null;
}

export function resolveType(self: Layer): Type {
    return resolveContribution(self)?.value ?? self.definition.layer.type;
}

const registration = createRegistrationOperations<Unit & Layer>()("layer", "contributions");

export function setContribution(entry: Contribution<Type>): Change<Unit & Layer> {
    assert(entry.group?.id === "layer", "layer contributions must use the layer group", TypeError);

    return registration.set(entry);
}

export const removeContribution = registration.remove;

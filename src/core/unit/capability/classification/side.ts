import type { State as BattleState, Result } from "../../../battle/state.js";
import type { Side } from "../../../side.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export interface Definition {
    readonly value: Side;
}

export interface State {
    readonly value: Side;
}

export interface Sided {
    readonly definition: { readonly side: Definition };
    readonly side: State;
}

export function hasSideDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & Sided["definition"] {
    return "side" in definition;
}

export function hasSide<U extends Unit>(unit: U): unit is U & Sided {
    return "side" in unit && hasSideDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<Sided, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Sided> {
    return { state: battle, value: { ...unit, side: { value: unit.definition.side.value } } };
}

export function side(value: Side): (unit: Unit) => boolean {
    return (unit) => hasSide(unit) && unit.side.value === value;
}

export function areHostile(left: Unit & Sided, right: Unit & Sided): boolean {
    return (left.side.value === "ENEMY") !== (right.side.value === "ENEMY");
}

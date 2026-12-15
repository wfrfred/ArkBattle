import type { State as BattleState, Result } from "../../../battle/state.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export interface Definition {
    readonly groups: readonly string[];
    readonly filters: readonly string[];
}

export interface State {}

export interface Tags {
    readonly definition: { readonly tags: Definition };
    readonly tags: State;
}

export function hasTagsDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & Tags["definition"] {
    return "tags" in definition;
}

export function hasTags<U extends Unit>(unit: U): unit is U & Tags {
    return "tags" in unit && hasTagsDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<Tags, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Tags> {
    return { state: battle, value: { ...unit, tags: {} } };
}

export function groupTag(tag: string): (unit: Unit) => boolean {
    return (unit) => hasTags(unit) && unit.definition.tags.groups.includes(tag);
}

export function filterTag(tag: string): (unit: Unit) => boolean {
    return (unit) => hasTags(unit) && unit.definition.tags.filters.includes(tag);
}

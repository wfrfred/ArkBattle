import type { State as BattleState, Result } from "../../../battle/state.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export const RANKS = ["NORMAL", "ELITE", "BOSS"] as const;

export type Rank = (typeof RANKS)[number];

export interface Definition {
    readonly value: Rank;
}

export interface State {}

export interface Ranked {
    readonly definition: { readonly rank: Definition };
    readonly rank: State;
}

export function hasRankDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & Ranked["definition"] {
    return "rank" in definition;
}

export function hasRank<U extends Unit>(unit: U): unit is U & Ranked {
    return "rank" in unit && hasRankDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<Ranked, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Ranked> {
    return { state: battle, value: { ...unit, rank: {} } };
}

export function rank(values: readonly Rank[]): (unit: Unit) => boolean {
    return (unit) => hasRank(unit) && values.includes(unit.definition.rank.value);
}

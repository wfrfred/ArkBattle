import type { State as BattleState, Result } from "../../../battle/state.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";
import type { BaseProfession, Profession, ProfessionPair, SubProfession } from "./professions.js";

export type ProfessionDefinition<P extends BaseProfession = BaseProfession> = ProfessionPair<P> & {
    readonly extra: readonly Profession[];
};

export interface State {}

export interface ProfessionCapability<P extends BaseProfession = BaseProfession> {
    readonly definition: { readonly profession: ProfessionDefinition<P> };
    readonly profession: State;
}

export function hasProfessionDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & ProfessionCapability["definition"] {
    return "profession" in definition;
}

export function hasProfession<U extends Unit>(unit: U): unit is U & ProfessionCapability {
    return "profession" in unit && hasProfessionDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<ProfessionCapability, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & ProfessionCapability> {
    return { state: battle, value: { ...unit, profession: {} } };
}

export function profession(
    values: readonly BaseProfession[],
    includeExtra: boolean,
): (unit: Unit) => boolean {
    return (unit) => {
        if (!hasProfession(unit)) {
            return false;
        }

        const { base, extra } = unit.definition.profession;

        return (
            values.includes(base) || (includeExtra && extra.some((entry) => values.includes(entry)))
        );
    };
}

export function subProfession(values: readonly SubProfession[]): (unit: Unit) => boolean {
    return (unit) => {
        if (!hasProfession(unit)) {
            return false;
        }

        const { sub } = unit.definition.profession;

        return sub !== null && values.includes(sub);
    };
}

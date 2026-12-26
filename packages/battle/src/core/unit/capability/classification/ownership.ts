import type { Deployment } from "../../../battle/deployment/deployment.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import type { Ref } from "../../../common/ref.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export interface Definition {}

export interface State {
    readonly deployment: Ref<Deployment> | null;
}

export interface Ownership {
    readonly definition: { readonly ownership: Definition };
    readonly ownership: State;
}

export function hasOwnershipDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & Ownership["definition"] {
    return "ownership" in definition;
}

export function hasOwnership<U extends Unit>(unit: U): unit is U & Ownership {
    return "ownership" in unit && hasOwnershipDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<Ownership, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Ownership> {
    return { state: battle, value: { ...unit, ownership: { deployment: null } } };
}

export function setOwnership<U extends Unit & Ownership>(unit: U, deployment: Ref<Deployment>): U {
    return { ...unit, ownership: { deployment } };
}

export function deploymentOf(unit: Unit): Ref<Deployment> | null {
    return hasOwnership(unit) ? unit.ownership.deployment : null;
}

export function belongsTo(unit: Unit, deployment: Ref<Deployment>): boolean {
    return deploymentOf(unit) === deployment;
}

export function sameDeployment(left: Unit, right: Unit): boolean {
    const deployment = deploymentOf(left);

    return deployment !== null && belongsTo(right, deployment);
}

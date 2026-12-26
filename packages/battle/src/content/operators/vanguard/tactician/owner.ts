import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { Ownership } from "../../../../core/unit/capability/classification/index.js";
import { add, all, type Unit } from "../../../../core/unit/index.js";
import { inheritOwnership, ownerOf, summonOwner, type Owner } from "../../common/summon-owner.js";
import { isRallyPoint } from "./rally-point.js";

interface Derived extends Unit {
    readonly tacticianOwner: Owner;
}

export function addDerived(battle: BattleState, unit: Unit & Ownership, source: Unit) {
    const owner = summonOwner(battle, source);
    if (owner === null) {
        return battle;
    }

    const derived: Derived = { ...inheritOwnership(unit, source), tacticianOwner: owner };

    return add(battle, derived);
}

function isDerived(unit: Unit): unit is Derived {
    return "tacticianOwner" in unit;
}

export function reinforcementOwner(battle: BattleState, unit: Unit): Owner | null {
    if (isDerived(unit)) {
        return unit.tacticianOwner;
    }

    return isRallyPoint(unit) ? summonOwner(battle, unit) : null;
}

export function belongsTo(battle: BattleState, unit: Unit, owner: Owner): boolean {
    return reinforcementOwner(battle, unit)?.reference === owner.reference;
}

export function reinforcements(battle: BattleState, host: Ref<Unit>) {
    const owner = ownerOf(battle, host);

    return all(battle).filter(
        (unit) => unit.lifecycle === "ACTIVE" && belongsTo(battle, unit, owner),
    );
}

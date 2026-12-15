import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { ownerOf, type Owner } from "../../common/summon-owner.js";

export function belongsTo(unit: Unit, owner: Owner): boolean {
    return (
        "tacticianOwner" in unit.definition && unit.definition.tacticianOwner === owner.reference
    );
}

export function reinforcements(battle: BattleState, host: Ref<Unit>) {
    const owner = ownerOf(battle, host);

    return all(battle).filter((unit) => unit.lifecycle === "ACTIVE" && belongsTo(unit, owner));
}

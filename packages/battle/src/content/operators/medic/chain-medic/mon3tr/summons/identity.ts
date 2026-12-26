import type { State } from "../../../../../../core/battle/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import { ownerOf, summonOwner } from "../../../../common/summon-owner.js";
import { tokenId } from "../parameters.js";

export function ownsReconstruction(source: Unit, target: Unit, battle: State) {
    return (
        target.definition.id === tokenId &&
        summonOwner(battle, target)?.reference === ownerOf(battle, ref(source)).reference
    );
}

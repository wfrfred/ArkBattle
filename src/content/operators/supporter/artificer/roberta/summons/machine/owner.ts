import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import type * as card from "../../../../../../../core/battle/deployment/deck/card/index.js";
import type { Unit } from "../../../../../../../core/unit/index.js";

export type Owner =
    | { readonly type: "CARD"; readonly reference: Ref<card.Card> }
    | { readonly type: "UNIT"; readonly reference: Ref<Unit> };

export function activeOwner(owner: Owner): (battle: BattleState) => Ref<Unit> | undefined {
    if (owner.type === "UNIT") {
        return (battle) =>
            owner.reference.get(battle)?.lifecycle === "ACTIVE" ? owner.reference : undefined;
    }

    return (battle) =>
        owner.reference.get(battle)?.units.find((unit) => unit.get(battle)?.lifecycle === "ACTIVE");
}

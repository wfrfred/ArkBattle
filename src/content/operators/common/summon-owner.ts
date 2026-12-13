import type { State as BattleState } from "../../../core/battle/index.js";
import type { Contribution } from "../../../core/common/contribution.js";
import type { Ref } from "../../../core/common/ref.js";
import { cardForUnit } from "../../../core/battle/deployment/index.js";
import type {
    Card,
    SelectionRestriction,
} from "../../../core/battle/deployment/deck/card/index.js";
import type { Unit } from "../../../core/unit/index.js";

export type Owner =
    | { readonly type: "CARD"; readonly reference: Ref<Card> }
    | { readonly type: "UNIT"; readonly reference: Ref<Unit> };

export function ownerOf(battle: BattleState, host: Ref<Unit>): Owner {
    const reference = cardForUnit(battle, host);

    return reference === null ? { type: "UNIT", reference: host } : { type: "CARD", reference };
}

export function activeOwner(owner: Owner): (battle: BattleState) => Ref<Unit> | undefined {
    if (owner.type === "UNIT") {
        return (battle) =>
            owner.reference.get(battle)?.lifecycle === "ACTIVE" ? owner.reference : undefined;
    }

    return (battle) =>
        owner.reference.get(battle)?.units.find((unit) => unit.get(battle)?.lifecycle === "ACTIVE");
}

export function requireActiveOwner(owner: Owner): Contribution<SelectionRestriction> {
    const resolveOwner = activeOwner(owner);

    return {
        id: "summon/active-owner",
        group: null,
        value: { allows: (battle) => resolveOwner(battle) !== undefined },
    };
}

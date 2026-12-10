import { replaceIn } from "../../../common/object.js";
import { create, type Query } from "../../../common/query.js";
import { set, remove } from "../../../common/collection/entries.js";
import type { Contribution } from "../../../common/contribution.js";
import type { Ref } from "../../../common/ref.js";
import type { State as BattleState } from "../../state.js";
import type { Card } from "./card/card.js";

export type Ordering = (battle: BattleState, left: Card, right: Card) => number;

export function ordered(battle: BattleState): Query<Card> {
    return create(() => battle.deployment.deck.order.values()).map((reference) =>
        reference.get(battle)!,
    );
}

export function contains(battle: BattleState, reference: Ref<Card>): boolean {
    return battle.deployment.deck.order.includes(reference);
}

export function setOrderingContribution(
    battle: BattleState,
    entry: Contribution<Ordering>,
): BattleState {
    return replaceIn(
        battle,
        ["deployment", "deck", "ordering"],
        set(battle.deployment.deck.ordering, entry),
    );
}

export function removeOrderingContribution(battle: BattleState, id: string): BattleState {
    return replaceIn(
        battle,
        ["deployment", "deck", "ordering"],
        remove(battle.deployment.deck.ordering, id),
    );
}

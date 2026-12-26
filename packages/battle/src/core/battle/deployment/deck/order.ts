import type { Ref } from "../../../common/ref.js";
import { replace, type Deployment } from "../deployment.js";
import { replaceIn } from "../../../common/object.js";
import { create, type Query } from "../../../common/query.js";
import type { State as BattleState } from "../../state.js";
import type { Card } from "./card/card.js";

export type Ordering = (battle: BattleState, left: Card, right: Card) => number;

export function ordered(battle: BattleState, deployment: Ref<Deployment>): Query<Card> {
    return create(() => deployment.get(battle)!.deck.order.values()).map((reference) =>
        reference.get(battle)!,
    );
}

export function setOrdering(
    battle: BattleState,
    deployment: Ref<Deployment>,
    ordering: Ordering | null,
): BattleState {
    const account = deployment.get(battle)!;

    return replace(battle, replaceIn(account, ["deck", "ordering"], ordering));
}

import type { Ref } from "../../../common/ref.js";
import { replace, type Deployment } from "../deployment.js";
import type { Entry } from "../../../common/collection/entries.js";
import { replaceIn } from "../../../common/object.js";
import * as hooks from "../../../hook.js";
import type { State as BattleState } from "../../state.js";
import type { Card } from "./card/card.js";
import type { State } from "./deck.js";

export type CardAddedHook = hooks.Hook<Card, void>;

export const cardAdded = hooks.key<CardAddedHook, State>("deck.cardAdded");

export function setHook<H extends Entry>(
    battle: BattleState,
    deployment: Ref<Deployment>,
    key: hooks.Key<H, State>,
    entry: NoInfer<H>,
): BattleState {
    const account = deployment.get(battle)!;
    const next = account.deck.hooks.set(key, entry);

    return replace(battle, replaceIn(account, ["deck", "hooks"], next));
}

export function removeHook<H extends Entry>(
    battle: BattleState,
    deployment: Ref<Deployment>,
    key: hooks.Key<H, State>,
    id: string,
): BattleState {
    const account = deployment.get(battle)!;
    const next = account.deck.hooks.remove(key, id);

    return replace(battle, replaceIn(account, ["deck", "hooks"], next));
}

export function dispatchCardAdded(battle: BattleState, card: Card): BattleState {
    return hooks.dispatch(battle, card, undefined, {
        candidates: (current) => card.deployment.get(current)!.deck.hooks.get(cardAdded),
        find: (current, id) => card.deployment.get(current)!.deck.hooks.find(cardAdded, id),
    }).state;
}

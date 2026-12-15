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
    key: hooks.Key<H, State>,
    entry: NoInfer<H>,
): BattleState {
    const next = battle.deployment.deck.hooks.set(key, entry);

    return replaceIn(battle, ["deployment", "deck", "hooks"], next);
}

export function removeHook<H extends Entry>(
    battle: BattleState,
    key: hooks.Key<H, State>,
    id: string,
): BattleState {
    const next = battle.deployment.deck.hooks.remove(key, id);

    return replaceIn(battle, ["deployment", "deck", "hooks"], next);
}

export function dispatchCardAdded(battle: BattleState, card: Card): BattleState {
    return hooks.dispatch(battle, card, undefined, {
        candidates: (current) => current.deployment.deck.hooks.get(cardAdded),
        find: (current, id) => current.deployment.deck.hooks.find(cardAdded, id),
    }).state;
}

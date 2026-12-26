import { replaceIn } from "../../../common/object.js";
import type { Ref } from "../../../common/ref.js";
import type { State as BattleState } from "../../state.js";
import { replace as replaceDeployment, type Deployment } from "../deployment.js";
import { ref, type Card } from "./card/card.js";
import { advance as advanceCard } from "./card/operations.js";
import { dispatchCardAdded } from "./hook.js";
import { register } from "../../../lifetime/operations.js";
import { sort as sortCards } from "../../../common/collection/order.js";
import { ordered } from "./order.js";

export function add(battle: BattleState, self: Card): BattleState {
    const account = self.deployment.get(battle)!;
    const { deck } = account;
    const reference = ref(self);

    battle = replaceDeployment(
        battle,
        replaceIn(account, ["deck"], {
            ...deck,
            cards: deck.cards.add(reference, self),
            order: [...deck.order, reference],
        }),
    );

    battle = register(battle, reference, []);

    return dispatchCardAdded(battle, self);
}

export function replace(battle: BattleState, self: Card): BattleState {
    const account = self.deployment.get(battle)!;
    const cards = account.deck.cards.replace(ref(self), self);

    return replaceDeployment(battle, replaceIn(account, ["deck", "cards"], cards));
}

export function advance(battle: BattleState): BattleState {
    const accounts = battle.deployments.values();

    for (const account of accounts) {
        for (const card of account.deck.cards.keys()) {
            battle = advanceCard(battle, card);
        }

        battle = sort(battle, ref(account));
    }

    return battle;
}

export function sort(battle: BattleState, deployment: Ref<Deployment>): BattleState {
    const account = deployment.get(battle)!;
    const { ordering, order: previous } = account.deck;
    if (ordering === null) {
        return battle;
    }

    const order = sortCards(ordered(battle, deployment), (left, right) =>
        ordering(battle, left, right),
    ).map(ref);

    return order.every((ref, index) => ref === previous[index])
        ? battle
        : replaceDeployment(battle, replaceIn(account, ["deck", "order"], order));
}

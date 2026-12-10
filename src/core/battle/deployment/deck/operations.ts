import { replaceIn } from "../../../common/object.js";
import type { Ref } from "../../../common/ref.js";
import { resolve } from "../../../common/contribution.js";
import type { State as BattleState } from "../../state.js";
import { ref, type Card } from "./card/card.js";
import { advance as advanceCard } from "./card/operations.js";
import { all } from "./deck.js";
import { register } from "../../../lifetime/operations.js";
import { chain, sort as sortCards } from "../../../common/collection/order.js";
import { ordered } from "./order.js";

function hasSupply(card: Card): boolean {
    return (
        card.supply.stock > 0 ||
        (card.policy === "QUEUED" && card.supply.pending > 0) ||
        card.definition.supply.consumption === 0
    );
}

function withMembership(
    order: readonly Ref<Card>[],
    reference: Ref<Card>,
    member: boolean,
): readonly Ref<Card>[] {
    if (member === order.includes(reference)) {
        return order;
    }

    return member ? [...order, reference] : order.filter((candidate) => candidate !== reference);
}

export function enter(battle: BattleState, reference: Ref<Card>): BattleState {
    if (battle.deployment.deck.cards.get(reference) === undefined) {
        throw new RangeError("unknown store key");
    }

    const order = withMembership(battle.deployment.deck.order, reference, true);

    return replaceIn(battle, ["deployment", "deck", "order"], order);
}

export function leave(battle: BattleState, reference: Ref<Card>): BattleState {
    const order = withMembership(battle.deployment.deck.order, reference, false);

    return replaceIn(battle, ["deployment", "deck", "order"], order);
}

export function add(battle: BattleState, self: Card): BattleState {
    const { deck } = battle.deployment;
    const reference = ref(self);

    battle = replaceIn(battle, ["deployment", "deck"], {
        ...deck,
        cards: deck.cards.add(reference, self),
        order: hasSupply(self) ? [...deck.order, reference] : deck.order,
    });

    return register(battle, reference, []);
}

export function replace(battle: BattleState, self: Card): BattleState {
    const { deck } = battle.deployment;
    const reference = ref(self);
    const cards = deck.cards.replace(reference, self);
    if (cards === deck.cards) {
        return battle;
    }

    const previous = reference.get(battle)!;
    const supplied = hasSupply(self);
    // A refresh without a supply transition must preserve explicit membership decisions.
    const order =
        hasSupply(previous) === supplied
            ? deck.order
            : withMembership(deck.order, reference, supplied);

    return replaceIn(battle, ["deployment", "deck"], { ...deck, cards, order });
}

export function advance(battle: BattleState): BattleState {
    const candidates = all(battle);

    for (const candidate of candidates) {
        battle = advanceCard(battle, ref(candidate));
    }

    return sort(battle);
}

export function sort(battle: BattleState): BattleState {
    const { ordering, order: previous } = battle.deployment.deck;
    const [first, ...rest] = resolve(ordering);
    if (first === undefined) {
        return battle;
    }

    const compare = chain(
        (left: Card, right: Card) => first(battle, left, right),
        ...rest.map((rule) => (left: Card, right: Card) => rule(battle, left, right)),
    );
    const order = sortCards(ordered(battle), compare).map(ref);

    return order.every((ref, index) => ref === previous[index])
        ? battle
        : replaceIn(battle, ["deployment", "deck", "order"], order);
}

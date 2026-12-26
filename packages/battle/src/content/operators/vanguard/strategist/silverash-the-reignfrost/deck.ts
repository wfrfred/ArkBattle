import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import type { Deployment } from "../../../../../core/battle/deployment/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { isOperator, profession } from "../../../common/roster.js";
import type { Eye } from "./summons/eye.js";

const professions = [
    "GUARD",
    "SNIPER",
    "DEFENDER",
    "MEDIC",
    "SUPPORTER",
    "CASTER",
    "SPECIALIST",
    "VANGUARD",
    "TOKEN",
    "TRAP",
    null,
];

export function ordering(eye: Ref<Eye>): deck.Ordering {
    return (battle, a, b) => {
        const price = cards.dp.resolveCost(battle, a) - cards.dp.resolveCost(battle, b);
        if (price !== 0) {
            return price;
        }

        const affected = eye.get(battle)!.state.affected;

        const rank = (card: cards.Card) => {
            const reference = cards.ref(card);
            if (reference === eye) {
                return affected.length + 1;
            }

            const index = affected.indexOf(reference);

            return index < 0 ? affected.length : index;
        };

        const priority =
            rank(a) - rank(b) ||
            professions.indexOf(profession(a)) - professions.indexOf(profession(b));
        if (priority !== 0 || a.unitDefinition.id === b.unitDefinition.id) {
            return priority;
        }

        return a.unitDefinition.id < b.unitDefinition.id ? -1 : 1;
    };
}

export function preferred(card: cards.Card) {
    const base = profession(card);

    return base === "GUARD" || base === "SNIPER" || base === "CASTER";
}

export function listed(battle: BattleState, deployment: Ref<Deployment>) {
    return deck
        .ordered(battle, deployment)
        .filter(isOperator)
        .filter((card) => cards.isListed(battle, card));
}

export function left(battle: BattleState, eye: Ref<Eye>) {
    const anchor = eye.get(battle)!;
    const order = anchor.deployment.get(battle)!.deck.order;
    const index = cards.isListed(battle, anchor) ? order.indexOf(eye) : -1;

    return listed(battle, anchor.deployment).filter(
        (card) => order.indexOf(cards.ref(card)) < index,
    );
}

export function neighbor(battle: BattleState, eye: Ref<Eye>) {
    const anchor = eye.get(battle)!;
    if (!cards.isListed(battle, anchor)) {
        return;
    }

    const { deployment } = anchor;
    const order = deployment.get(battle)!.deck.order;
    const index = order.indexOf(eye);
    let fallback: cards.Card | undefined;
    let right: cards.Card | undefined;

    for (const card of listed(battle, deployment)) {
        if (order.indexOf(cards.ref(card)) < index) {
            fallback = card;
        } else if (preferred(card)) {
            return card;
        } else {
            right ??= card;
        }
    }

    return right ?? fallback;
}

const priceId = "silverash-the-reignfrost/price";

export function changePrice(
    battle: BattleState,
    eye: Ref<Eye>,
    target: Ref<cards.Card>,
    change: { discount: number } | { cost: number },
) {
    const card = target.get(battle)!;
    const previous =
        card.dp.contributions.find((entry) => entry.id === priceId)?.value.finalAddition ?? 0;
    const value =
        "discount" in change
            ? cards.dp.create({ finalAddition: previous - change.discount })
            : cards.dp.create(change);
    battle = deck.replace(
        battle,
        cards.dp.setCostContribution(card, { id: priceId, group: null, value }),
    );
    const state = eye.get(battle)!.state;
    battle = cards.setState(battle, eye, {
        ...state,
        affected: [...state.affected.filter((ref) => ref !== target), target],
    });

    return cards.setHook(battle, target, cards.beforeDeploy, {
        id: priceId,
        priority: 0,
        invoke(current, { card }, input) {
            const latest = eye.get(current)!.state;
            current = cards.setState(current, eye, {
                ...latest,
                affected: latest.affected.filter((ref) => ref !== card),
            });
            current = deck.replace(
                current,
                cards.dp.removeCostContribution(card.get(current)!, priceId),
            );

            return {
                state: cards.removeHook(current, card, cards.beforeDeploy, priceId),
                value: input,
            };
        },
    });
}

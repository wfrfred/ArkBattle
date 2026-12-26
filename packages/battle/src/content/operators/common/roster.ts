import type { State as BattleState } from "../../../core/battle/index.js";
import type { Deployment } from "../../../core/battle/deployment/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as cards from "../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../core/battle/deployment/deck/index.js";
import {
    hasProfessionDefinition,
    hasSideDefinition,
    hasTagsDefinition,
    type BaseProfession,
} from "../../../core/unit/capability/classification/index.js";
import { update, type Change, type Unit } from "../../../core/unit/index.js";
import { initialChange } from "./card.js";

export function profession(card: cards.Card): BaseProfession | null {
    const definition = card.unitDefinition;

    return hasProfessionDefinition(definition) ? definition.profession.base : null;
}

export function isOperator(card: cards.Card) {
    const base = profession(card);

    return base !== null && base !== "TOKEN" && base !== "TRAP";
}

export function alliedGroup(group: string) {
    return (card: cards.Card) => {
        const unit = card.unitDefinition;

        return (
            isOperator(card) &&
            hasSideDefinition(unit) &&
            unit.side.value === "ALLY" &&
            hasTagsDefinition(unit) &&
            unit.tags.groups.includes(group)
        );
    };
}

function applyToDeployed(battle: BattleState, card: cards.Card, change: Change<Unit>) {
    for (const target of card.units) {
        if (target.get(battle)?.lifecycle === "ACTIVE") {
            battle = update(battle, target, change);
        }
    }

    return battle;
}

export function setRosterBonus(
    battle: BattleState,
    deployment: Ref<Deployment>,
    id: string,
    accepts: (card: cards.Card) => boolean,
    createBonus: (contributionId: string) => Change<Unit>,
): BattleState {
    const bonus = createBonus(`@card/${id}`);
    const hook = initialChange(id, bonus);

    function register(battle: BattleState, candidate: cards.Card) {
        const reference = cards.ref(candidate);
        const card = reference.get(battle);
        if (card === undefined || !accepts(card)) {
            return battle;
        }

        battle = cards.setHook(battle, reference, cards.unitInitHooks, hook);

        return applyToDeployed(battle, card, bonus);
    }

    battle = deck.setHook(battle, deployment, deck.cardAdded, {
        id,
        priority: 0,
        invoke: (battle, card) => ({ state: register(battle, card), value: undefined }),
    });

    for (const card of cards.all(battle, deployment)) {
        battle = register(battle, card);
    }

    return battle;
}

export function removeRosterBonus(
    battle: BattleState,
    deployment: Ref<Deployment>,
    id: string,
    createRemoval: (contributionId: string) => Change<Unit>,
): BattleState {
    const clear = createRemoval(`@card/${id}`);
    battle = deck.removeHook(battle, deployment, deck.cardAdded, id);

    for (const card of cards.all(battle, deployment)) {
        if (card.hooks.find(cards.unitInitHooks, id) !== undefined) {
            battle = cards.removeHook(battle, cards.ref(card), cards.unitInitHooks, id);
            battle = applyToDeployed(battle, card, clear);
        }
    }

    return battle;
}

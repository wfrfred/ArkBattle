import type { State as BattleState } from "../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { entered, ref, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "wild-mane/forward";

function isGuard(card: cards.Card): boolean {
    const definition = card.unitDefinition;
    if (!("classification" in definition)) {
        return false;
    }

    const classification = definition.classification;

    return (
        typeof classification === "object" &&
        classification !== null &&
        "type" in classification &&
        classification.type === "OPERATOR" &&
        "profession" in classification &&
        classification.profession === "GUARD"
    );
}

function reduceGuardCosts(
    battle: BattleState,
    self: Unit,
    talent: NonNullable<Parameters["talent"]>,
): BattleState {
    const sourceCard = cardForUnit(battle, ref(self));
    if (
        !talent.repeat &&
        sourceCard !== null &&
        battle.deployment.history.filter(({ card }) => card === sourceCard).length > 1
    ) {
        return battle;
    }
    for (const card of cards.all(battle)) {
        if (card.units.length !== 0 || !isGuard(card)) {
            continue;
        }

        const previous =
            card.dp.contributions.find((entry) => entry.id === id)?.value.finalAddition ?? 0;
        const reduction = Math.max(talent.perStack * talent.maxStacks, previous + talent.perStack);
        if (previous === reduction) {
            continue;
        }

        battle = replace(
            battle,
            cards.dp.setCostContribution(card, {
                id,
                group: null,
                value: cards.dp.create({ finalAddition: reduction }),
            }),
        );
        battle = cards.setHook(battle, cards.ref(card), cards.beforeDeploy, {
            id,
            priority: 0,
            invoke(state, request, input) {
                const current = request.card.get(state)!;
                state = replace(state, cards.dp.removeCostContribution(current, id));

                return {
                    state: cards.removeHook(state, request.card, cards.beforeDeploy, id),
                    value: input,
                };
            },
        });
    }

    return battle;
}

export function hooks(talent: Parameters["talent"]): Hooks {
    return talent === null
        ? Hooks.empty()
        : Hooks.empty().set(entered, {
              id,
              priority: 0,
              invoke: (state, self) => ({
                  state: reduceGuardCosts(state, self, talent),
                  value: undefined,
              }),
          });
}

import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Deployment } from "../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    deploymentOf,
    hasProfessionDefinition,
} from "../../../../../core/unit/capability/classification/index.js";
import { removed } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "fang-the-fire-sharpened/next-deployment";

function eligible(card: cards.Card): boolean {
    const definition = card.unitDefinition;

    return (
        hasProfessionDefinition(definition) &&
        definition.profession.base !== "TOKEN" &&
        definition.profession.base !== "TRAP"
    );
}

function consume(battle: BattleState, deployment: Ref<Deployment>): BattleState {
    for (const card of cards.all(battle, deployment)) {
        battle = replace(battle, cards.dp.removeCostContribution(card, id));
        battle = cards.removeHook(battle, cards.ref(card), cards.beforeDeploy, id);
    }

    return battle;
}

function discount(
    battle: BattleState,
    deployment: Ref<Deployment>,
    reduction: number,
): BattleState {
    for (const card of cards.all(battle, deployment)) {
        if (!eligible(card)) {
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
            invoke: (state, _request, input) => ({
                state: consume(state, deployment),
                value: input,
            }),
        });
    }

    return battle;
}

export function hooks(talent: Parameters["talent"]): Hooks {
    return talent === null
        ? Hooks.empty()
        : Hooks.empty().set(removed, {
              id,
              priority: 0,
              invoke(battle, { reason, unit }) {
                  const deployment = deploymentOf(unit);

                  return {
                      state:
                          reason === "RETREAT" && deployment
                              ? discount(battle, deployment, talent.next)
                              : battle,
                      value: undefined,
                  };
              },
          });
}

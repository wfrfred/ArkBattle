import type { State as BattleState } from "../../../../core/battle/index.js";
import { cardForUnit, type Deployment } from "../../../../core/battle/deployment/index.js";
import * as cards from "../../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../core/battle/deployment/deck/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Hooks } from "../../../../core/hook.js";
import { deploymentOf } from "../../../../core/unit/capability/classification/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { isOperator } from "../../common/roster.js";

function discountLeftmost(
    battle: BattleState,
    deployment: Ref<Deployment>,
    adjustment: number,
    id: string,
) {
    const target = deck
        .ordered(battle, deployment)
        .filter(isOperator)
        .find(
            (card) =>
                cards.isEligible(battle, card) &&
                cards.isListed(battle, card) &&
                cards.isInHand(battle, card),
        );
    if (!target) {
        return battle;
    }

    battle = deck.replace(
        battle,
        cards.dp.setCostContribution(target, {
            id,
            group: null,
            value: cards.dp.create({ finalAddition: adjustment }),
        }),
    );

    return cards.setHook(battle, cards.ref(target), cards.beforeDeploy, {
        id,
        priority: 0,
        invoke(battle, { card }, input) {
            battle = deck.replace(battle, cards.dp.removeCostContribution(card.get(battle)!, id));

            return { state: cards.removeHook(battle, card, cards.beforeDeploy, id), value: input };
        },
    });
}

export function firstDeployment(adjustment: number | null): Hooks {
    return adjustment === null
        ? Hooks.empty()
        : Hooks.empty().set(entered, {
              id: "strategist/first-deployment",
              priority: 1,
              invoke(battle, self) {
                  const deployment = deploymentOf(self);
                  if (!deployment) {
                      return { state: battle, value: undefined };
                  }

                  const owner = cardForUnit(battle, ref(self));
                  const repeat =
                      owner !== null &&
                      deployment
                          .get(battle)!
                          .history.some(
                              (entry) => entry.card === owner && entry.unit !== ref(self),
                          );

                  return {
                      state: repeat
                          ? battle
                          : discountLeftmost(
                                battle,
                                deployment,
                                adjustment,
                                `strategist/discount/${self.ref.id}`,
                            ),
                      value: undefined,
                  };
              },
          });
}

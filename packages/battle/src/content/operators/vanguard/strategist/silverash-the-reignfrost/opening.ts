import type { State as BattleState } from "../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Hooks } from "../../../../../core/hook.js";
import { deploymentOf } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import { isOperator } from "../../../common/roster.js";
import { ordering } from "./deck.js";
import type { Parameters } from "./parameters.js";
import { findEye, provide, type Eye } from "./summons/eye.js";

const id = "silverash-the-reignfrost/opening";
const redeployId = "silverash-the-reignfrost/redeploy";

function grantRedeploymentBonus(
    battle: BattleState,
    card: Ref<cards.Card>,
    talent: Parameters["opening"],
) {
    let current = cards.supply.setRedeployTimeContribution(card.get(battle)!, {
        id: redeployId,
        group: null,
        value: [modifier({ finalScaler: talent.redeploy })],
    });
    if (talent.cap !== 0) {
        current = cards.dp.setCostContribution(current, {
            id: redeployId,
            group: null,
            value: cards.dp.create({ maxMultiplier: talent.cap }),
        });
    }

    battle = deck.replace(battle, current);

    return cards.setHook(battle, card, cards.beforeDeploy, {
        id: redeployId,
        priority: 0,
        invoke(battle, { card }, input) {
            const cleared = cards.supply.removeRedeployTimeContribution(
                card.get(battle)!,
                redeployId,
            );
            battle = deck.replace(battle, cards.dp.removeCostContribution(cleared, redeployId));

            return {
                state: cards.removeHook(battle, card, cards.beforeDeploy, redeployId),
                value: input,
            };
        },
    });
}

function grantOpeningBonus(battle: BattleState, self: units.Unit, talent: Parameters["opening"]) {
    const host = units.ref(self);
    const card = cardForUnit(battle, host);
    if (card !== null) {
        battle = units.update(
            battle,
            host,
            units.setHook(units.removed, {
                id: redeployId,
                priority: 1,
                invoke: (battle) => ({
                    state: grantRedeploymentBonus(battle, card, talent),
                    value: undefined,
                }),
            }),
        );
    }
    if (talent.attack !== 0 && offense.hasOffense(self)) {
        battle = units.update(
            battle,
            units.ref(self),
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: talent.attack })],
            }),
        );
    }

    return skills.hasSkill(self)
        ? skills.modify(battle, units.ref(self), talent.sp, false).state
        : battle;
}

function watchDeployment(
    battle: BattleState,
    card: cards.Card,
    eye: Ref<Eye>,
    talent: Parameters["opening"],
) {
    if (!isOperator(card)) {
        return battle;
    }

    return cards.setHook(battle, cards.ref(card), cards.beforeDeploy, {
        id,
        priority: 100,
        invoke(battle, request, input) {
            const current = request.card.get(battle)!;
            // Draw precedes beforeDeploy. Check the pre-draw supply on a query-only value before discounts expire.
            const listed = cards.isListed(
                battle,
                cards.supply.recharge(
                    current,
                    request.quote?.stock ?? current.definition.supply.consumption,
                ),
            );
            const order = current.deployment.get(battle)!.deck.order;
            if (
                !listed ||
                !cards.isListed(battle, eye.get(battle)!) ||
                order.indexOf(request.card) >= order.indexOf(eye)
            ) {
                return { state: battle, value: input };
            }

            const hooks = input.hooks.set(units.entered, {
                id,
                priority: 2,
                invoke: (battle, self) => ({
                    state: grantOpeningBonus(battle, self, talent),
                    value: undefined,
                }),
            });

            return { state: battle, value: { ...input, hooks } };
        },
    });
}

export function hooks({ eye, opening }: Parameters) {
    return Hooks.empty()
        .set(units.entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                const host = units.ref(self);
                const deployment = deploymentOf(self);
                if (!deployment) {
                    return { state: grantOpeningBonus(battle, self, opening), value: undefined };
                }

                battle = provide(battle, deployment, host, eye);

                if (host.get(battle)?.lifecycle !== "ACTIVE") {
                    return { state: battle, value: undefined };
                }

                const anchor = cards.ref(findEye(battle, host)!);
                battle = deck.setOrdering(battle, deployment, ordering(anchor));
                battle = deck.sort(battle, deployment);

                for (const card of cards.all(battle, deployment)) {
                    battle = watchDeployment(battle, card, anchor, opening);
                }

                battle = deck.setHook(battle, deployment, deck.cardAdded, {
                    id,
                    priority: 0,
                    invoke(battle, card) {
                        battle = watchDeployment(battle, card, anchor, opening);

                        return { state: deck.sort(battle, deployment), value: undefined };
                    },
                });

                return { state: grantOpeningBonus(battle, self, opening), value: undefined };
            },
        })
        .set(units.removing, {
            id,
            priority: 0,
            invoke(battle, { unit }) {
                const deployment = deploymentOf(unit);
                if (!deployment) {
                    return { state: battle, value: undefined };
                }

                battle = deck.removeHook(battle, deployment, deck.cardAdded, id);

                for (const card of cards.all(battle, deployment)) {
                    battle = cards.removeHook(battle, cards.ref(card), cards.beforeDeploy, id);
                }

                return { state: deck.setOrdering(battle, deployment, null), value: undefined };
            },
        });
}

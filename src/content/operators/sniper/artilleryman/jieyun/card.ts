import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/index.js";
import { create as standard } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

const id = "bdhkgt/first-deployment";

export function createCard({ attributes: { cost, redeployTime }, talent }: Parameters) {
    const base = standard({ cost, redeployTime, placement: "RANGED" });
    if (talent === null || talent.costAdjustment === 0) {
        return base;
    }

    return {
        ...base,
        dp: {
            ...base.dp,
            parameters: { ...base.dp.parameters, finalAddition: talent.costAdjustment },
        },
        hooks: base.hooks.set(cards.beforeDeploy, {
            id,
            priority: 0,
            invoke(battle, request, input) {
                const card = request.card.get(battle)!;
                // Price has already been settled; only future deployments lose the discount.
                battle = replace(
                    battle,
                    cards.dp.setCostContribution(card, {
                        id,
                        group: null,
                        value: cards.dp.create({ finalAddition: -talent.costAdjustment }),
                    }),
                );

                return {
                    state: cards.removeHook(battle, request.card, cards.beforeDeploy, id),
                    value: input,
                };
            },
        }),
    };
}

import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { initialCard, type State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/ref.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { entered, removing, remove, type Unit } from "../../../../../../core/unit/index.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import { associatedCard, ownerOf, requireActiveOwner } from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { create, covers } from "./unit.js";

export function current(battle: State, host: Ref<Unit>) {
    return associatedCard(battle, ownerOf(battle, host), tokenId)?.units.find(
        (unit) => unit.get(battle)?.lifecycle === "ACTIVE",
    );
}

export function reconstructionCard(token: Parameters["reconstruction"]) {
    const { attributes, stock } = token;

    return initialCard({
        unitDefinition: create(token),
        definition: {
            policy: "DEFAULT",
            slot: 0,
            dp: { parameters: cards.dp.create({ cost: attributes.cost }) },
            supply: {
                stock: 0,
                consumption: 1,
                stockLimit: stock,
                activeLimit: 1,
                cooldown: secondsToTicks(attributes.redeployTime),
            },
            deployment: cards.standardDeployment,
            selectionRestrictions: [requireActiveOwner],
            deploymentRestrictions: [],
            hooks: Hooks.empty(),
            initialize: (battle) => ({ state: battle, value: {} }),
        },
    });
}

export function checkRange(battle: State, host: Ref<Unit>) {
    const token = current(battle, host);
    const source = host.get(battle);
    if (!source || !token || covers(source, token.get(battle)!.occupancy.tile)) {
        return battle;
    }

    const card = token.get(battle)!.deployable.card!;
    battle = forceRetreat(battle, token);

    return replace(battle, cards.supply.setCooldown(card.get(battle)!, 0));
}

export function supply(token: Parameters["reconstruction"]) {
    return Hooks.empty()
        .set(entered, {
            id: "mon3tr/supply",
            priority: 0,
            invoke(battle, self) {
                const card = associatedCard(battle, ownerOf(battle, ref(self)), tokenId);
                if (card && !card.units.length && !card.supply.stock) {
                    battle = replace(battle, cards.supply.recharge(card, token.stock));
                }

                return { state: battle, value: undefined };
            },
        })
        .set(removing, {
            id: "mon3tr/recall",
            priority: 0,
            invoke(battle, { unit, reason }) {
                const token = current(battle, ref(unit));
                if (reason !== "REDEPLOY_SELF" && token) {
                    battle = remove(battle, token, { reason: "SCRIPT" });
                }

                return { state: battle, value: undefined };
            },
        });
}

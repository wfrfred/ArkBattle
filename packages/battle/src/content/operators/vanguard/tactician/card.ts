import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../core/battle/deployment/deck/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { entered, removing, ref, remove } from "../../../../core/unit/index.js";
import { associatedCard, ownerOf, requireActiveOwner } from "../../common/summon-owner.js";
import { reinforcements } from "./owner.js";

export function createRallyCard(redeployTime: number): card.Definition<object, "DEFAULT"> {
    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: 0 }) },
        slot: 0,
        supply: {
            stock: 0,
            stockLimit: 1,
            activeLimit: 1,
            consumption: 1,
            cooldown: secondsToTicks(redeployTime),
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: card.standardDeployment,
        deploymentRestrictions: [],
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function supplyHooks(tokenId: string) {
    return Hooks.empty()
        .set(entered, {
            id: "tactician/rally-supply",
            priority: 0,
            invoke(battle, unit) {
                const existing = associatedCard(battle, ownerOf(battle, ref(unit)), tokenId);
                if (existing === undefined) {
                    return { state: battle, value: undefined };
                }

                const empty = card.supply.consume(existing, existing.supply.stock);

                return {
                    state: replace(
                        battle,
                        card.supply.setCooldown(card.supply.recharge(empty, 1), 0),
                    ),
                    value: undefined,
                };
            },
        })
        .set(removing, {
            id: "tactician/rally-cleanup",
            priority: 0,
            invoke(battle, { unit }) {
                const host = ref(unit);

                for (const reinforcement of reinforcements(battle, host).map(ref)) {
                    battle = remove(battle, reinforcement, { reason: "SCRIPT" });
                }

                return { state: battle, value: undefined };
            },
        });
}

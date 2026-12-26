import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { initialCard } from "../../../../../../core/battle/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { entered, ref } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import { associatedCard, ownerOf, requireActiveOwner } from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { create } from "./unit.js";

type Cage = NonNullable<Parameters["cage"]>;

export function phantomCard(cage: Cage) {
    return initialCard({
        unitDefinition: create(cage),
        definition: {
            policy: "DEFAULT",
            slot: 0,
            dp: { parameters: cards.dp.create({ cost: cage.attributes.cost }) },
            supply: {
                stock: 0,
                consumption: 1,
                stockLimit: cage.stockLimit,
                activeLimit: cage.activeLimit,
                cooldown: secondsToTicks(cage.attributes.redeployTime),
            },
            selectionRestrictions: [requireActiveOwner],
            deployment: cards.standardDeployment,
            acceptsUnitPlacement(battle, request) {
                const tile = getTile(battle.battlefield.map, request.tilePosition)?.state;

                return (
                    request.direction === null &&
                    tile?.elevation === "LOWLAND" &&
                    (tile.placement === cage.position || tile.placement === "ALL") &&
                    (tile.siteCondition === null || tile.siteCondition === normal)
                );
            },
            hooks: Hooks.empty(),
            initialize: (battle) => ({ state: battle, value: {} }),
        },
    });
}

export function supply(cage: Cage) {
    return Hooks.empty().set(entered, {
        id: "nightingale/phantom-supply",
        priority: 0,
        invoke(battle, self) {
            const card = associatedCard(battle, ownerOf(battle, ref(self)), tokenId);
            if (card) {
                battle = replace(battle, cards.supply.recharge(card, cage.count));
            }

            return { state: battle, value: undefined };
        },
    });
}

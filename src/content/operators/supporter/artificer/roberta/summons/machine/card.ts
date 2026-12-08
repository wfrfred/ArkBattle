import {
    dp,
    type Definition as CardDefinition,
} from "../../../../../../../core/battle/deployment/deck/card/index.js";
import { get as getTile } from "../../../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../../core/tick.js";
import { normal as normalSite } from "../../../../../../terrain/condition.js";
import type { MachineParameters } from "../../parameters.js";
import { activeOwner, type Owner } from "../../../../../common/summon-owner.js";

export function createCard(
    owner: Owner,
    parameters: MachineParameters,
): CardDefinition<object, "DEFAULT"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "DEFAULT",
        dp: { parameters: dp.create({ cost: parameters.attributes.cost }) },
        slot: 0,
        supply: {
            stock: parameters.initialStock,
            stockLimit: parameters.stockLimit,
            activeLimit: parameters.activeLimit,
            consumption: 1,
            cooldown: secondsToTicks(parameters.attributes.redeployTime),
        },
        restrictions: [
            {
                id: "roberta/machine-deployment",
                group: null,
                value: {
                    allows(current, { request }) {
                        const tile = getTile(current.battlefield.map, request.tilePosition);

                        return (
                            resolveOwner(current) !== undefined &&
                            tile !== undefined &&
                            (tile.state.siteCondition === null ||
                                tile.state.siteCondition === normalSite)
                        );
                    },
                },
            },
        ],
        hooks: Hooks.empty(),
        initialize: (current) => ({ state: current, value: {} }),
    };
}

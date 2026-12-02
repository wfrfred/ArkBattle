import {
    dp,
    type Definition as CardDefinition,
} from "../../../core/battle/deployment/deck/card/index.js";
import { get as getTile } from "../../../core/battlefield/map/map.js";
import { Hooks } from "../../../core/hook.js";
import { secondsToTicks } from "../../../core/tick.js";
import { normal as normalSite } from "../../terrain/condition.js";

import type { State as BattleState } from "../../../core/battle/index.js";
import { cardForUnit } from "../../../core/battle/deployment/index.js";
import { ref, type Unit } from "../../../core/unit/index.js";

export type Placement = "MELEE" | "RANGED" | "ALL";

export interface Parameters {
    readonly placement: Placement;
    readonly cost: number;
    readonly redeployTime: number;
}

export function create({
    cost,
    redeployTime,
    placement,
}: Parameters): CardDefinition<object, "UNIQUE"> {
    return {
        dp: {
            parameters: dp.create({ cost, step: 0.5, maxMultiplier: 2 }),
            increase: true,
        },
        slot: 1,
        policy: "UNIQUE",
        supply: {
            stock: 1,
            consumption: 1,
            stockLimit: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(redeployTime),
        },
        restrictions: [
            {
                id: "deployment/site",
                group: null,
                value: {
                    allows(battle, { request }) {
                        const tile = getTile(battle.battlefield.map, request.tilePosition);

                        return (
                            tile !== undefined &&
                            tile.state.placement !== "NONE" &&
                            (placement === "ALL" ||
                                tile.state.placement === placement ||
                                tile.state.placement === "ALL") &&
                            (tile.state.siteCondition === null ||
                                tile.state.siteCondition === normalSite)
                        );
                    },
                },
            },
        ],
        hooks: Hooks.empty(),
        initialize: (battle) => ({ state: battle, value: {} }),
    };
}

export function resolveBaseDeploymentCost(battle: BattleState, unit: Unit): number {
    const card = cardForUnit(battle, ref(unit))?.get(battle);
    if (card !== undefined) {
        return dp.resolveBaseCost(card);
    }

    return "baseDeploymentCost" in unit.definition &&
        typeof unit.definition.baseDeploymentCost === "number"
        ? unit.definition.baseDeploymentCost
        : 0;
}

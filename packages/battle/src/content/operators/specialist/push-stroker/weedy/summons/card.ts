import { initialCard } from "../../../../../../core/battle/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { normal } from "../../../../../terrain/condition.js";
import { requireActiveOwner } from "../../../../common/summon-owner.js";
import type { Cannon, Skill } from "../parameters.js";
import { create } from "./unit.js";

function card({ attributes, stock }: Cannon): cards.Definition<object, "UNIQUE"> {
    return {
        policy: "UNIQUE",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: attributes.cost }), increase: false },
        supply: {
            stock,
            stockLimit: stock,
            consumption: 1,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        deployment: cards.standardDeployment,
        selectionRestrictions: [requireActiveOwner],
        acceptsUnitPlacement(battle, { tilePosition, direction }) {
            const tile = get(battle.battlefield.map, tilePosition)?.state;

            return (
                direction !== null &&
                tile !== undefined &&
                tile.placement !== "NONE" &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        initialize: (state) => ({ state, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function cannonCard(token: Cannon, skill: Skill) {
    return initialCard({ definition: card(token), unitDefinition: create(token, skill) });
}

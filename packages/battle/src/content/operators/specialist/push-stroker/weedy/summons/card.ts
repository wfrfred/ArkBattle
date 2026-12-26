import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { entered, ref } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import type { Cannon, Skill } from "../parameters.js";
import { belongsTo } from "./link.js";
import { create } from "./unit.js";

function card(owner: Owner, { attributes, stock }: Cannon): cards.Definition<object, "UNIQUE"> {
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
        selectionRestrictions: [requireActiveOwner(owner)],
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

export function supply(token: Cannon | null, skill: Skill) {
    if (token === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "weedy/water-cannon",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null) {
                return { state: battle, value: undefined };
            }

            if (cards.all(battle, deployment).some((c) => belongsTo(c.unitDefinition, owner))) {
                return { state: battle, value: undefined };
            }

            const result = cards.initialize(battle, deployment, {
                definition: card(owner, token),
                unitDefinition: create(owner, token, skill),
            });

            return { state: cards.add(result.state, result.value), value: undefined };
        },
    });
}

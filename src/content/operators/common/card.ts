import {
    dp,
    beforeDeploy,
    removeHook,
    unitInitHooks,
    type Definition as CardDefinition,
    type UnitInitHook,
} from "../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../core/battle/deployment/deck/index.js";
import { get as getTile } from "../../../core/battlefield/map/map.js";
import { Hooks } from "../../../core/hook.js";
import { secondsToTicks } from "../../../core/tick.js";
import { normal as normalSite } from "../../terrain/condition.js";

import type { State as BattleState } from "../../../core/battle/index.js";
import { cardForUnit } from "../../../core/battle/deployment/index.js";
import { ref, update, type Change, type Unit } from "../../../core/unit/index.js";

import type { Placement } from "../../../core/placement.js";

export interface Parameters {
    readonly placement: Exclude<Placement, "NONE">;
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
        selectionRestrictions: [],
        deploymentRestrictions: [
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

export function createWithTalent(
    parameters: {
        readonly attributes: Pick<Parameters, "cost" | "redeployTime">;
        readonly position: Parameters["placement"];
    },
    talent: UnitInitHook | null,
): CardDefinition<object, "UNIQUE"> {
    const { cost, redeployTime } = parameters.attributes;
    const base = create({ cost, redeployTime, placement: parameters.position });

    return talent === null ? base : { ...base, hooks: base.hooks.set(unitInitHooks, talent) };
}

export function initialChange(id: string, change: Change<Unit>): UnitInitHook {
    return {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: update(battle, ref(self), change),
            value: undefined,
        }),
    };
}

export function firstDeploymentAdjustment(
    base: CardDefinition<object, "UNIQUE">,
    id: string,
    adjustment: number,
): CardDefinition<object, "UNIQUE"> {
    if (adjustment === 0) {
        return base;
    }

    return {
        ...base,
        dp: {
            ...base.dp,
            parameters: {
                ...base.dp.parameters,
                finalAddition: base.dp.parameters.finalAddition + adjustment,
            },
        },
        hooks: base.hooks.set(beforeDeploy, {
            id,
            priority: 0,
            invoke(battle, request, input) {
                const card = request.card.get(battle)!;
                // Price has already been settled; only future deployments lose the discount.
                battle = replace(
                    battle,
                    dp.setCostContribution(card, {
                        id,
                        group: null,
                        value: dp.create({ finalAddition: -adjustment }),
                    }),
                );

                return {
                    state: removeHook(battle, request.card, beforeDeploy, id),
                    value: input,
                };
            },
        }),
    };
}

export function originCost(battle: BattleState, unit: Unit): number | null {
    const card = cardForUnit(battle, ref(unit))?.get(battle);
    if (card === undefined) {
        return null;
    }

    const { cost, baseAddition } = card.definition.dp.parameters;

    return Math.max(0, Math.floor(cost + baseAddition));
}

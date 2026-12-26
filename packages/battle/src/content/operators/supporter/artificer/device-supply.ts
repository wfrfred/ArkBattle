import { initialCard, type State as BattleState } from "../../../../core/battle/index.js";
import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../core/battle/deployment/deck/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { associatedCard, ownerOf, requireActiveOwner } from "../../common/summon-owner.js";

export interface SupplyParameters {
    readonly attributes: { readonly cost: number; readonly redeployTime: number };
    readonly initialStock: number;
    readonly stockLimit: number;
    readonly activeLimit: number;
}

export function deviceCard(parameters: SupplyParameters, unitDefinition: card.UnitDefinition) {
    return initialCard({ definition: createCard(parameters), unitDefinition });
}

export function deployedDevices(battle: BattleState, host: Ref<Unit>, tokenId: string) {
    const current = associatedCard(battle, ownerOf(battle, host), tokenId);

    return current?.units.filter((unit) => unit.get(battle)?.lifecycle === "ACTIVE") ?? [];
}

export function recharge(
    battle: BattleState,
    host: Ref<Unit>,
    tokenId: string,
    count: number,
): BattleState {
    const current = associatedCard(battle, ownerOf(battle, host), tokenId);

    return current === undefined ? battle : replace(battle, card.supply.recharge(current, count));
}

export function supplyHooks(tokenId: string, initialStock: number) {
    return Hooks.empty().set(entered, {
        id: "artificer/device-supply",
        priority: 0,
        invoke(battle, self) {
            const current = associatedCard(battle, ownerOf(battle, ref(self)), tokenId);
            if (current === undefined) {
                return { state: battle, value: undefined };
            }

            const empty = card.supply.consume(current, current.supply.stock);
            const stocked = card.supply.recharge(empty, initialStock);

            return {
                state: replace(battle, card.supply.setCooldown(stocked, 0)),
                value: undefined,
            };
        },
    });
}

function createCard(parameters: SupplyParameters): card.Definition<object, "DEFAULT"> {
    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: parameters.attributes.cost }) },
        slot: 0,
        supply: {
            stock: 0,
            stockLimit: parameters.stockLimit,
            activeLimit: parameters.activeLimit,
            consumption: 1,
            cooldown: secondsToTicks(parameters.attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(current, request) {
            const tile = getTile(current.battlefield.map, request.tilePosition);

            return (
                tile !== undefined &&
                (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
            );
        },
        hooks: Hooks.empty(),
        initialize: (current) => ({ state: current, value: {} }),
    };
}

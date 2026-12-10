import type { State as BattleState } from "../../../../core/battle/index.js";
import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { enter, leave } from "../../../../core/battle/deployment/deck/index.js";
import { replace } from "../../../../core/battle/deployment/deck/operations.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, removing, ref, type Unit } from "../../../../core/unit/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { activeOwner, ownerOf, type Owner } from "../../common/summon-owner.js";

export interface SupplyParameters {
    readonly attributes: { readonly cost: number; readonly redeployTime: number };
    readonly initialStock: number;
    readonly stockLimit: number;
    readonly activeLimit: number;
}

type DeviceDefinition = card.UnitDefinition & { readonly deviceOwner: Owner["reference"] };

function deviceCard(battle: BattleState, owner: Owner, tokenId: string): card.Card | undefined {
    return card
        .all(battle)
        .find(
            (candidate) =>
                candidate.unitDefinition.id === tokenId &&
                "deviceOwner" in candidate.unitDefinition &&
                candidate.unitDefinition.deviceOwner === owner.reference,
        );
}

export function recharge(
    battle: BattleState,
    host: Ref<Unit>,
    tokenId: string,
    count: number,
): BattleState {
    const current = deviceCard(battle, ownerOf(battle, host), tokenId);

    return current === undefined ? battle : replace(battle, card.supply.recharge(current, count));
}

function endSupply(battle: BattleState, host: Ref<Unit>, tokenId: string): BattleState {
    const current = deviceCard(battle, ownerOf(battle, host), tokenId);

    return current === undefined ? battle : leave(battle, card.ref(current));
}

function initializeSupply(
    battle: BattleState,
    host: Ref<Unit>,
    tokenId: string,
    parameters: SupplyParameters,
    device: (owner: Owner) => DeviceDefinition,
): BattleState {
    const owner = ownerOf(battle, host);
    const existing = deviceCard(battle, owner, tokenId);
    if (existing !== undefined) {
        const empty = card.supply.consume(existing, existing.supply.stock);

        battle = replace(
            battle,
            card.supply.setCooldown(card.supply.recharge(empty, parameters.initialStock), 0),
        );

        return enter(battle, card.ref(existing));
    }

    const initialized = card.initialize(battle, {
        unitDefinition: device(owner),
        definition: createCard(owner, tokenId, parameters),
    });

    return card.add(initialized.state, initialized.value);
}

export function supplyHooks(
    tokenId: string,
    parameters: SupplyParameters,
    device: (owner: Owner) => DeviceDefinition,
) {
    return Hooks.empty()
        .set(entered, {
            id: "artificer/device-supply",
            priority: 0,
            invoke: (battle, self) => ({
                state: initializeSupply(battle, ref(self), tokenId, parameters, device),
                value: undefined,
            }),
        })
        .set(removing, {
            id: "artificer/end-device-supply",
            priority: 0,
            invoke: (battle, { unit }) => ({
                state: endSupply(battle, ref(unit), tokenId),
                value: undefined,
            }),
        });
}

function createCard(
    owner: Owner,
    tokenId: string,
    parameters: SupplyParameters,
): card.Definition<object, "DEFAULT"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: parameters.attributes.cost }) },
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
                id: "artificer/device-deployment",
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

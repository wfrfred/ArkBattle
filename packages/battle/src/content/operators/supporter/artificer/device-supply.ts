import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Deployment } from "../../../../core/battle/deployment/index.js";
import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../core/battle/deployment/deck/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Hooks } from "../../../../core/hook.js";
import { all, entered, ref, type Unit } from "../../../../core/unit/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import {
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../common/summon-owner.js";

export interface SupplyParameters {
    readonly attributes: { readonly cost: number; readonly redeployTime: number };
    readonly initialStock: number;
    readonly stockLimit: number;
    readonly activeLimit: number;
}

type DeviceDefinition = card.UnitDefinition & { readonly deviceOwner: Owner["reference"] };

function matchesDevice(definition: Unit["definition"], owner: Owner, tokenId: string) {
    return (
        definition.id === tokenId &&
        "deviceOwner" in definition &&
        definition.deviceOwner === owner.reference
    );
}

function deviceCard(
    battle: BattleState,
    deployment: Ref<Deployment>,
    owner: Owner,
    tokenId: string,
): card.Card | undefined {
    return card
        .all(battle, deployment)
        .find((candidate) => matchesDevice(candidate.unitDefinition, owner, tokenId));
}

export function deployedDevices(battle: BattleState, host: Ref<Unit>, tokenId: string) {
    const owner = ownerOf(battle, host);

    return all(battle)
        .filter(
            (unit) => unit.lifecycle === "ACTIVE" && matchesDevice(unit.definition, owner, tokenId),
        )
        .map(ref)
        .toArray();
}

export function recharge(
    battle: BattleState,
    host: Ref<Unit>,
    tokenId: string,
    count: number,
): BattleState {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return battle;
    }

    const current = deviceCard(battle, deployment, owner, tokenId);

    return current === undefined ? battle : replace(battle, card.supply.recharge(current, count));
}

function initializeSupply(
    battle: BattleState,
    host: Ref<Unit>,
    tokenId: string,
    parameters: SupplyParameters,
    device: (owner: Owner) => DeviceDefinition,
): BattleState {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return battle;
    }

    const existing = deviceCard(battle, deployment, owner, tokenId);
    if (existing !== undefined) {
        const empty = card.supply.consume(existing, existing.supply.stock);

        return replace(
            battle,
            card.supply.setCooldown(card.supply.recharge(empty, parameters.initialStock), 0),
        );
    }

    const initialized = card.initialize(battle, deployment, {
        unitDefinition: device(owner),
        definition: createCard(owner, parameters),
    });

    return card.add(initialized.state, initialized.value);
}

export function supplyHooks(
    tokenId: string,
    parameters: SupplyParameters,
    device: (owner: Owner) => DeviceDefinition,
) {
    return Hooks.empty().set(entered, {
        id: "artificer/device-supply",
        priority: 0,
        invoke: (battle, self) => ({
            state: initializeSupply(battle, ref(self), tokenId, parameters, device),
            value: undefined,
        }),
    });
}

function createCard(
    owner: Owner,
    parameters: SupplyParameters,
): card.Definition<object, "DEFAULT"> {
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
        selectionRestrictions: [requireActiveOwner(owner)],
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

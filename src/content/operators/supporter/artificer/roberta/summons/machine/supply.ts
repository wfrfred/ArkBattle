import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import { cardForUnit } from "../../../../../../../core/battle/deployment/index.js";
import * as card from "../../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../../core/battle/deployment/deck/operations.js";
import { get as getTile } from "../../../../../../../core/battlefield/map/map.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import { Hooks } from "../../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../../core/tick.js";
import { entered, removing, ref, type Unit } from "../../../../../../../core/unit/index.js";
import { normal as normalSite } from "../../../../../../terrain/condition.js";
import { tokenId, type MachineParameters } from "../../parameters.js";
import { machine } from "./unit.js";
import { activeOwner, type Owner } from "./owner.js";

function ownerOf(battle: BattleState, host: Ref<Unit>): Owner {
    const reference = cardForUnit(battle, host);

    return reference === null ? { type: "UNIT", reference: host } : { type: "CARD", reference };
}

function machineCard(battle: BattleState, owner: Owner): card.Card | undefined {
    return card
        .all(battle)
        .find(
            (candidate) =>
                candidate.unitDefinition.id === tokenId &&
                "machineOwner" in candidate.unitDefinition &&
                candidate.unitDefinition.machineOwner === owner.reference,
        );
}

export function recharge(battle: BattleState, host: Ref<Unit>, count: number): BattleState {
    const current = machineCard(battle, ownerOf(battle, host));

    return current === undefined ? battle : replace(battle, card.supply.recharge(current, count));
}

export function endSupply(battle: BattleState, host: Ref<Unit>): BattleState {
    const current = machineCard(battle, ownerOf(battle, host));

    return current === undefined
        ? battle
        : replace(battle, card.supply.consume(current, current.supply.stock));
}

export function initializeSupply(
    battle: BattleState,
    host: Ref<Unit>,
    parameters: MachineParameters,
): BattleState {
    const owner = ownerOf(battle, host);
    const existing = machineCard(battle, owner);
    if (existing !== undefined) {
        const empty = card.supply.consume(existing, existing.supply.stock);

        return replace(
            battle,
            card.supply.setCooldown(card.supply.recharge(empty, parameters.initialStock), 0),
        );
    }

    const resolveOwner = activeOwner(owner);
    const initialized = card.initialize(battle, {
        unitDefinition: machine(owner, parameters),
        definition: {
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
        },
    });

    return card.add(initialized.state, initialized.value);
}

export function supplyHooks(machine: MachineParameters) {
    return Hooks.empty()
        .set(entered, {
            id: "roberta/machine-supply",
            priority: 0,
            invoke: (battle, self) => ({
                state: initializeSupply(battle, ref(self), machine),
                value: undefined,
            }),
        })
        .set(removing, {
            id: "roberta/end-machine-supply",
            priority: 0,
            invoke: (battle, { unit }) => ({
                state: endSupply(battle, ref(unit)),
                value: undefined,
            }),
        });
}

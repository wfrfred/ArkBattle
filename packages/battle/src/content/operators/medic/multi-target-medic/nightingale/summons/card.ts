import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import { get as getTile } from "../../../../../../core/battlefield/map/map.js";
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
import type { Parameters } from "../parameters.js";
import { create } from "./unit.js";

type Cage = NonNullable<Parameters["cage"]>;

const ownerKey = Symbol("nightingale/phantom-owner");

function createCard(
    owner: Owner,
    cage: Cage,
): cards.Definition<object, "DEFAULT"> & { [ownerKey]: Owner["reference"] } {
    return {
        [ownerKey]: owner.reference,
        policy: "DEFAULT",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: cage.attributes.cost }) },
        supply: {
            stock: cage.count,
            consumption: 1,
            stockLimit: cage.stockLimit,
            activeLimit: cage.activeLimit,
            cooldown: secondsToTicks(cage.attributes.redeployTime),
        },
        selectionRestrictions: [requireActiveOwner(owner)],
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
    };
}

export function supply(cage: Cage) {
    const unitDefinition = create(cage);

    return Hooks.empty().set(entered, {
        id: "nightingale/phantom-supply",
        priority: 0,
        invoke(battle, self) {
            const owner = ownerOf(battle, ref(self));
            const deployment = ownerDeployment(battle, owner);
            if (deployment === null) {
                return { state: battle, value: undefined };
            }

            const existing = cards
                .all(battle, deployment)
                .find(
                    ({ definition }) =>
                        ownerKey in definition && definition[ownerKey] === owner.reference,
                );
            if (existing) {
                return {
                    state: replace(battle, cards.supply.recharge(existing, cage.count)),
                    value: undefined,
                };
            }

            const initialized = cards.initialize(battle, deployment, {
                definition: createCard(owner, cage),
                unitDefinition,
            });

            return { state: cards.add(initialized.state, initialized.value), value: undefined };
        },
    });
}

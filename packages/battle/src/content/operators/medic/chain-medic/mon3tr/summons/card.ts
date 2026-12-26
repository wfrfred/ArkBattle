import type { Deployment } from "../../../../../../core/battle/deployment/index.js";
import * as cards from "../../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../../core/battle/deployment/deck/index.js";
import type { State } from "../../../../../../core/battle/index.js";
import { get } from "../../../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../../core/tick.js";
import { hasOccupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRangeTiles } from "../../../../../../core/unit/capability/range/index.js";
import { entered, removing, remove, type Unit } from "../../../../../../core/unit/index.js";
import { normal } from "../../../../../terrain/condition.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import {
    activeOwner,
    ownerDeployment,
    ownerOf,
    requireActiveOwner,
    type Owner,
} from "../../../../common/summon-owner.js";
import { tokenId, type Parameters } from "../parameters.js";
import { create } from "./unit.js";

function find(battle: State, deployment: Ref<Deployment>, owner: Owner) {
    return cards
        .all(battle, deployment)
        .find(
            ({ unitDefinition }) =>
                unitDefinition.id === tokenId &&
                "reconstructionOwner" in unitDefinition &&
                unitDefinition.reconstructionOwner === owner.reference,
        );
}

export function current(battle: State, host: Ref<Unit>) {
    const owner = ownerOf(battle, host);
    const deployment = ownerDeployment(battle, owner);
    if (deployment === null) {
        return undefined;
    }

    return find(battle, deployment, owner)?.units.find(
        (unit) => unit.get(battle)?.lifecycle === "ACTIVE",
    );
}

function covers(source: Unit, tile: TilePosition) {
    return (
        hasOccupancy(source) &&
        hasRange(source) &&
        containsTile(
            source.occupancy.tile,
            resolveRangeTiles(source),
            source.occupancy.direction,
        )(tile)
    );
}

function definition(
    { attributes, stock }: Parameters["reconstruction"],
    owner: Owner,
): cards.Definition<object, "DEFAULT"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "DEFAULT",
        slot: 0,
        dp: { parameters: cards.dp.create({ cost: attributes.cost }) },
        supply: {
            stock,
            consumption: 1,
            stockLimit: stock,
            activeLimit: 1,
            cooldown: secondsToTicks(attributes.redeployTime),
        },
        deployment: cards.standardDeployment,
        selectionRestrictions: [requireActiveOwner(owner)],
        acceptsUnitPlacement(battle, { tilePosition, direction }) {
            const source = resolveOwner(battle)?.get(battle);
            const tile = get(battle.battlefield.map, tilePosition)?.state;

            return (
                direction === null &&
                source !== undefined &&
                covers(source, tilePosition) &&
                tile?.elevation === "LOWLAND" &&
                (tile.placement === "MELEE" || tile.placement === "ALL") &&
                (tile.siteCondition === null || tile.siteCondition === normal)
            );
        },
        hooks: Hooks.empty(),
        initialize: (battle) => ({ state: battle, value: {} }),
    };
}

export function checkRange(battle: State, host: Ref<Unit>) {
    const token = current(battle, host);
    const source = host.get(battle);
    if (!source || !token || covers(source, token.get(battle)!.occupancy.tile)) {
        return battle;
    }

    const card = token.get(battle)!.deployable.card!;
    battle = forceRetreat(battle, token);

    return replace(battle, cards.supply.setCooldown(card.get(battle)!, 0));
}

export function supply(token: Parameters["reconstruction"]) {
    return Hooks.empty()
        .set(entered, {
            id: "mon3tr/supply",
            priority: 0,
            invoke(battle, self) {
                const owner = ownerOf(battle, ref(self));
                const deployment = ownerDeployment(battle, owner);
                if (deployment === null) {
                    return { state: battle, value: undefined };
                }

                const existing = find(battle, deployment, owner);
                if (existing) {
                    if (!existing.units.length && !existing.supply.stock) {
                        battle = replace(battle, cards.supply.recharge(existing, token.stock));
                    }
                } else {
                    const card = cards.initialize(battle, deployment, {
                        unitDefinition: create(token, owner),
                        definition: definition(token, owner),
                    });
                    battle = cards.add(card.state, card.value);
                }

                return { state: battle, value: undefined };
            },
        })
        .set(removing, {
            id: "mon3tr/recall",
            priority: 0,
            invoke(battle, { unit, reason }) {
                const token = current(battle, ref(unit));
                if (reason !== "REDEPLOY_SELF" && token) {
                    battle = remove(battle, token, { reason: "SCRIPT" });
                }

                return { state: battle, value: undefined };
            },
        });
}

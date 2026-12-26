import type { Deployment } from "../../../../core/battle/deployment/index.js";
import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../core/battle/deployment/deck/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { deploymentOf } from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRangeTiles } from "../../../../core/unit/capability/range/index.js";
import { entered, removing, ref, remove } from "../../../../core/unit/index.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { activeOwner, ownerOf, requireActiveOwner, type Owner } from "../../common/summon-owner.js";
import { reinforcements } from "./owner.js";

export function lowlandSite(battle: BattleState, position: TilePosition): boolean {
    const tile = getTile(battle.battlefield.map, position);

    return (
        tile?.state.elevation === "LOWLAND" &&
        (tile.state.placement === "MELEE" || tile.state.placement === "ALL") &&
        (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
    );
}

export function allSite(battle: BattleState, position: TilePosition): boolean {
    const tile = getTile(battle.battlefield.map, position);

    return (
        tile !== undefined &&
        tile.state.placement !== "NONE" &&
        (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
    );
}

function createCard(
    owner: Owner,
    cooldown: number,
    site: typeof lowlandSite,
): card.Definition<object, "DEFAULT"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: 0 }) },
        slot: 0,
        supply: { stock: 1, stockLimit: 1, activeLimit: 1, consumption: 1, cooldown },
        selectionRestrictions: [requireActiveOwner(owner)],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(battle, request) {
            const host = resolveOwner(battle)?.get(battle);

            return (
                host !== undefined &&
                hasRange(host) &&
                hasOccupancy(host) &&
                request.direction === null &&
                site(battle, request.tilePosition) &&
                at(battle.battlefield, request.tilePosition)?.support == null &&
                containsTile(
                    host.occupancy.tile,
                    resolveRangeTiles(host),
                    host.occupancy.direction,
                )(request.tilePosition)
            );
        },
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function supplyHooks(
    tokenId: string,
    cooldown: number,
    createUnit: (owner: Owner) => card.UnitDefinition,
    site: typeof lowlandSite,
) {
    function findCard(battle: BattleState, deployment: Ref<Deployment>, owner: Owner) {
        return card
            .all(battle, deployment)
            .find(
                ({ unitDefinition }) =>
                    unitDefinition.id === tokenId &&
                    "tacticianOwner" in unitDefinition &&
                    unitDefinition.tacticianOwner === owner.reference,
            );
    }

    return Hooks.empty()
        .set(entered, {
            id: "tactician/rally-supply",
            priority: 0,
            invoke(battle, unit) {
                const deployment = deploymentOf(unit);
                if (!deployment) {
                    return { state: battle, value: undefined };
                }

                const owner = ownerOf(battle, ref(unit));
                const existing = findCard(battle, deployment, owner);
                if (existing !== undefined) {
                    const empty = card.supply.consume(existing, existing.supply.stock);

                    return {
                        state: replace(
                            battle,
                            card.supply.setCooldown(card.supply.recharge(empty, 1), 0),
                        ),
                        value: undefined,
                    };
                }

                const initialized = card.initialize(battle, deployment, {
                    unitDefinition: createUnit(owner),
                    definition: createCard(owner, cooldown, site),
                });

                return { state: card.add(initialized.state, initialized.value), value: undefined };
            },
        })
        .set(removing, {
            id: "tactician/rally-cleanup",
            priority: 0,
            invoke(battle, { unit }) {
                const host = ref(unit);

                for (const reinforcement of reinforcements(battle, host).map(ref)) {
                    battle = remove(battle, reinforcement, { reason: "SCRIPT" });
                }

                return { state: battle, value: undefined };
            },
        });
}

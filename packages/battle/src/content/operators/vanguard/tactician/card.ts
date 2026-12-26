import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../core/battle/deployment/deck/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRangeTiles } from "../../../../core/unit/capability/range/index.js";
import { entered, removing, ref, remove } from "../../../../core/unit/index.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import {
    activeOwner,
    associatedCard,
    ownerOf,
    requireActiveOwner,
} from "../../common/summon-owner.js";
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

export function createRallyCard(
    redeployTime: number,
    site: typeof lowlandSite,
): card.Definition<object, "DEFAULT"> {
    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: 0 }) },
        slot: 0,
        supply: {
            stock: 0,
            stockLimit: 1,
            activeLimit: 1,
            consumption: 1,
            cooldown: secondsToTicks(redeployTime),
        },
        selectionRestrictions: [requireActiveOwner],
        deployment: card.standardDeployment,
        acceptsUnitPlacement(battle, request) {
            const host = activeOwner(battle, request.card.get(battle)!.owner)?.get(battle);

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

export function supplyHooks(tokenId: string) {
    return Hooks.empty()
        .set(entered, {
            id: "tactician/rally-supply",
            priority: 0,
            invoke(battle, unit) {
                const existing = associatedCard(battle, ownerOf(battle, ref(unit)), tokenId);
                if (existing === undefined) {
                    return { state: battle, value: undefined };
                }

                const empty = card.supply.consume(existing, existing.supply.stock);

                return {
                    state: replace(
                        battle,
                        card.supply.setCooldown(card.supply.recharge(empty, 1), 0),
                    ),
                    value: undefined,
                };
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

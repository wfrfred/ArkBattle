import type { State as BattleState } from "../../../../core/battle/index.js";
import * as card from "../../../../core/battle/deployment/deck/card/index.js";
import { enter, leave } from "../../../../core/battle/deployment/deck/index.js";
import { replace } from "../../../../core/battle/deployment/deck/operations.js";
import { get as getTile } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { hasRange } from "../../../../core/unit/capability/range/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { entered, removing, ref, remove, type Unit } from "../../../../core/unit/index.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { activeOwner, ownerOf, type Owner } from "../../common/summon-owner.js";
import { reinforcements } from "./owner.js";
import type { Deployable } from "../../../../core/unit/capability/deployable/index.js";

export function lowlandSite(battle: BattleState, position: TilePosition): boolean {
    const tile = getTile(battle.battlefield.map, position);

    return (
        tile?.state.elevation === "LOWLAND" &&
        (tile.state.placement === "MELEE" || tile.state.placement === "ALL") &&
        (tile.state.siteCondition === null || tile.state.siteCondition === normalSite)
    );
}

function createCard(owner: Owner, cooldown: number): card.Definition<object, "DEFAULT"> {
    const resolveOwner = activeOwner(owner);

    return {
        policy: "DEFAULT",
        dp: { parameters: card.dp.create({ cost: 0 }) },
        slot: 0,
        supply: { stock: 1, stockLimit: 1, activeLimit: 1, consumption: 1, cooldown },
        restrictions: [
            {
                id: "tactician/rally-site",
                group: null,
                value: {
                    allows(battle, { request }) {
                        const host = resolveOwner(battle)?.get(battle);

                        return (
                            host !== undefined &&
                            hasRange(host) &&
                            hasOccupancy(host) &&
                            request.direction === null &&
                            lowlandSite(battle, request.tilePosition) &&
                            at(battle.battlefield, request.tilePosition)?.support == null &&
                            containsTile(
                                host.occupancy.tile,
                                host.range.tiles,
                                host.occupancy.direction,
                            )(request.tilePosition)
                        );
                    },
                },
            },
        ],
        initialize: (battle) => ({ state: battle, value: {} }),
        hooks: Hooks.empty(),
    };
}

export function supplyHooks(
    tokenId: string,
    cooldown: number,
    createUnit: (owner: Owner) => (Unit & Deployable)["definition"],
) {
    function findCard(battle: BattleState, owner: Owner) {
        return card
            .all(battle)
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
                const owner = ownerOf(battle, ref(unit));
                const existing = findCard(battle, owner);
                if (existing !== undefined) {
                    const empty = card.supply.consume(existing, existing.supply.stock);

                    return {
                        state: enter(
                            replace(
                                battle,
                                card.supply.setCooldown(card.supply.recharge(empty, 1), 0),
                            ),
                            card.ref(existing),
                        ),
                        value: undefined,
                    };
                }

                const initialized = card.initialize(battle, {
                    unitDefinition: createUnit(owner),
                    definition: createCard(owner, cooldown),
                });

                return { state: card.add(initialized.state, initialized.value), value: undefined };
            },
        })
        .set(removing, {
            id: "tactician/rally-cleanup",
            priority: 0,
            invoke(battle, { unit }) {
                const host = ref(unit);
                const existing = findCard(battle, ownerOf(battle, host));
                if (existing !== undefined) {
                    battle = leave(battle, card.ref(existing));
                }
                for (const reinforcement of reinforcements(battle, host).map(ref)) {
                    battle = remove(battle, reinforcement, { reason: "SCRIPT" });
                }

                return { state: battle, value: undefined };
            },
        });
}

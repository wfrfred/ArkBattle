import type { Ref } from "../ref.js";
import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import type { Slot } from "arkbattle/core/unit/capability/occupancy/capability.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type {
    Placement,
    PlacementContext,
    PlacementDefinition,
    State,
    SummonDefinition,
} from "./board.js";
import { getTile, placementDefinition } from "./query.js";

function assertPlacement(placement: PlacementDefinition): void {
    assertNonnegativeSafeInteger(placement.deploymentCost, "deployment cost");
    assert(["MELEE", "RANGED", "ALL"].includes(placement.position), "invalid position", RangeError);
    assert(["OCCUPANT", "SUPPORT"].includes(placement.slot), "invalid placement slot", RangeError);
}

export function assertPlacementRules(
    placement: PlacementDefinition,
    summons: readonly SummonDefinition[],
): void {
    assertPlacement(placement);
    const ids = new Set<string>();

    for (const summon of summons) {
        assert(!ids.has(summon.id), `duplicate summon type ${summon.id}`, RangeError);
        ids.add(summon.id);
        assertNonnegativeSafeInteger(summon.limit, "summon limit");

        if (summon.range !== null) {
            assert(
                summon.range.every((tile) => Tile.is(tile)),
                "invalid summon range",
                RangeError,
            );
        }

        assertPlacement(summon.placement);
    }
}

export function acceptsPlacement(
    match: MatchState,
    player: Ref<PlayerState>,
    { tile, direction }: Placement,
    definition: PlacementDefinition,
    owner: PlacementContext["owner"],
): boolean {
    const site = getTile(match, player, tile);
    if (!site || site.placement === "NONE" || !Direction.is(direction)) {
        return false;
    }

    const { position, allowsSiteCondition, accepts } = definition;
    const rangedOnGround = owner === null && position === "RANGED" && site.elevation === "LOWLAND";
    if (
        !rangedOnGround &&
        position !== "ALL" &&
        site.placement !== "ALL" &&
        site.placement !== position
    ) {
        return false;
    }
    if (site.siteCondition !== null && !allowsSiteCondition?.(site.siteCondition)) {
        return false;
    }

    return !accepts || accepts({ tile, direction, site, owner });
}

// resolveSummons 已按最终主人复核召唤物，只有保留的落点参与占格和部署位结算。
export function acceptsFormation(
    match: MatchState,
    player: Ref<PlayerState>,
    board: State,
): boolean {
    const occupied: { tile: TilePosition; slot: Slot }[] = [];
    let remaining = board.deploymentLimit;

    for (const placement of board.placements) {
        const { unit, tile } = placement;
        const definition = placementDefinition(board, unit);
        if (
            unit.type === "OPERATOR" &&
            !acceptsPlacement(match, player, placement, definition, null)
        ) {
            return false;
        }

        const { slot, deploymentCost } = definition;
        remaining -= deploymentCost;

        if (
            remaining < 0 ||
            occupied.some((item) => item.slot === slot && Vec2.equal(item.tile, tile))
        ) {
            return false;
        }

        occupied.push({ tile, slot });
    }

    return true;
}

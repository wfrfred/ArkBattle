import type { Ref } from "../common/ref.js";
import type { SiteCondition, State as TileState } from "arkbattle/core/battlefield/map/tile.js";
import { assert, assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { Vec2 } from "arkbattle/core/common/vector.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import type { Slot } from "arkbattle/core/unit/capability/occupancy/capability.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { FormationEntry, FormationState, Placement } from "./formation.js";

export type BoardTile = Pick<
    TileState,
    "placement" | "elevation" | "passability" | "siteCondition"
>;

export interface BoardDefinition {
    readonly rows: number;
    readonly columns: number;
    readonly tile: (position: TilePosition) => BoardTile | undefined;
    readonly inArea?: (player: Ref<PlayerState>, position: TilePosition) => boolean;
}

export interface PlacementContext {
    readonly tile: TilePosition;
    readonly direction: Direction;
    readonly site: BoardTile;
    readonly owner: Pick<Placement, "tile" | "direction"> | null;
}

export interface PlacementDefinition {
    readonly position: Exclude<BoardTile["placement"], "NONE">;
    readonly slot: Slot;
    readonly deploymentCost: number;
    readonly allowsSiteCondition?: (condition: SiteCondition) => boolean;
    readonly accepts?: (context: PlacementContext) => boolean;
}

export interface SummonDefinition {
    readonly id: string;
    readonly limit: number;
    readonly range: readonly TilePosition[] | null;
    readonly placement: PlacementDefinition;
}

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

export function boardTile(
    match: MatchState,
    player: Ref<PlayerState>,
    tile: TilePosition,
): BoardTile | undefined {
    const { board } = match.definition;
    if (
        !player.get(match) ||
        !Tile.is(tile) ||
        tile[0] < 0 ||
        tile[1] < 0 ||
        tile[0] >= board.columns ||
        tile[1] >= board.rows ||
        board.inArea?.(player, tile) === false
    ) {
        return undefined;
    }

    return board.tile(tile);
}

function placementDefinition(
    player: PlayerState,
    entry: FormationEntry,
): PlacementDefinition | undefined {
    const { chess } = player.inventory;
    if (entry.type === "OPERATOR") {
        return chess.get(entry.chess)?.form.placement;
    }

    return chess.get(entry.owner)?.form.summons.find((item) => item.id === entry.summonId)
        ?.placement;
}

export function slotOf(player: PlayerState, entry: FormationEntry): Slot {
    return placementDefinition(player, entry)!.slot;
}

export function remainingDeployments(match: MatchState, player: Ref<PlayerState>): number {
    const state = player.get(match);
    if (!state) {
        return 0;
    }

    const { deploymentLimit, placements } = state.formation;

    return placements.reduce(
        (remaining, { entry }) => remaining - placementDefinition(state, entry)!.deploymentCost,
        deploymentLimit,
    );
}

export function acceptsPlacement(
    match: MatchState,
    player: Ref<PlayerState>,
    { tile, direction }: Placement,
    definition: PlacementDefinition,
    owner: PlacementContext["owner"],
): boolean {
    const site = boardTile(match, player, tile);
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
    formation: FormationState,
): boolean {
    const state = player.get(match);
    if (!state) {
        return false;
    }

    const occupied: { tile: TilePosition; slot: Slot }[] = [];
    let remaining = formation.deploymentLimit;

    for (const placement of formation.placements) {
        const { entry, tile } = placement;
        const definition = placementDefinition(state, entry);
        if (
            !definition ||
            (entry.type === "OPERATOR" &&
                !acceptsPlacement(match, player, placement, definition, null))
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

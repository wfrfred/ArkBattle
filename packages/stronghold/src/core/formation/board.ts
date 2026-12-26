import type { State as TileState } from "arkbattle/core/battlefield/map/tile.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Direction } from "arkbattle/core/geometry/direction.js";
import type { Slot } from "arkbattle/core/unit/capability/occupancy/capability.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import type { FormationEntry, Placement } from "./formation.js";

export type BoardTile = Pick<
    TileState,
    "placement" | "elevation" | "passability" | "siteCondition"
>;

export interface BoardDefinition {
    readonly rows: number;
    readonly columns: number;
    readonly tile?: (position: TilePosition) => BoardTile | undefined;
    readonly inArea?: (match: MatchState, player: PlayerIndex, position: TilePosition) => boolean;
}

const ground: BoardTile = {
    placement: "MELEE",
    elevation: "LOWLAND",
    passability: "ALL",
    siteCondition: null,
};

export function boardTile(
    match: MatchState,
    player: PlayerIndex,
    tile: TilePosition,
): BoardTile | undefined {
    if (!match.players[player] || !Tile.is(tile) || tile[0] < 0 || tile[1] < 0) {
        return undefined;
    }
    const board = match.definition.board;
    if (!board) {
        return ground;
    }
    if (
        tile[0] >= board.columns ||
        tile[1] >= board.rows ||
        board.inArea?.(match, player, tile) === false
    ) {
        return undefined;
    }
    return board.tile ? board.tile(tile) : ground;
}

export interface PlacementContext extends Placement {
    readonly player: PlayerIndex;
    readonly site: BoardTile;
    readonly owner: Placement | null;
}

export interface PlacementDefinition {
    readonly position?: Exclude<BoardTile["placement"], "NONE">;
    readonly slot?: Slot;
    readonly deploymentCost?: number;
    readonly accepts?: (context: PlacementContext) => boolean;
}

export interface SummonDefinition {
    readonly id: string;
    readonly limit: number;
    readonly range?: readonly TilePosition[];
    readonly placement?: PlacementDefinition;
}

function placementDefinition(
    player: PlayerState,
    entry: FormationEntry,
): PlacementDefinition | undefined {
    if (entry.type === "OPERATOR") {
        return player.inventory.chess.get(entry.chess)?.definition.placement;
    }
    const summons = player.inventory.chess.get(entry.owner)?.definition.summons;
    return summons?.find((summon) => summon.id === entry.summonId)?.placement;
}

export function slotOf(player: PlayerState, entry: FormationEntry): Slot {
    return placementDefinition(player, entry)?.slot ?? "OCCUPANT";
}

export function deploymentUsed(player: PlayerState, placements: readonly Placement[]): number {
    let used = 0;
    for (const { entry } of placements) {
        const cost = placementDefinition(player, entry)?.deploymentCost ?? 1;
        assertNonnegativeSafeInteger(cost, "deployment cost");
        used += cost;
    }
    return used;
}

export function remainingDeployments(match: MatchState, player: PlayerIndex): number {
    const state = match.players[player];
    if (!state) {
        return 0;
    }
    const { deploymentLimit, placements } = state.formation;
    return deploymentLimit - deploymentUsed(state, placements);
}

export function acceptsPlacement(
    match: MatchState,
    player: PlayerIndex,
    placement: Placement,
    owner: Placement | null,
): boolean {
    const site = boardTile(match, player, placement.tile);
    if (!site || site.placement === "NONE" || !Direction.is(placement.direction)) {
        return false;
    }
    const definition = placementDefinition(match.players[player]!, placement.entry);
    const position = definition?.position ?? "ALL";
    const rangedOnGround =
        placement.entry.type === "OPERATOR" &&
        position === "RANGED" &&
        site.elevation === "LOWLAND";
    if (
        !rangedOnGround &&
        position !== "ALL" &&
        site.placement !== "ALL" &&
        site.placement !== position
    ) {
        return false;
    }
    return definition?.accepts
        ? definition.accepts({ ...placement, player, site, owner })
        : site.siteCondition === null;
}

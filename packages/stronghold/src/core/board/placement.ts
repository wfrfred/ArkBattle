import { get } from "arkbattle/core/battlefield/map/map.js";
import type { State as BattlefieldState } from "arkbattle/core/battlefield/state.js";
import { remove } from "arkbattle/core/battlefield/unit.js";
import { canPlace, type Deployable } from "arkbattle/core/unit/capability/deployable/index.js";
import type { Initial as Destination } from "arkbattle/core/unit/capability/occupancy/index.js";
import type { Chess } from "../chess/chess.js";
import type { Placement, State } from "./board.js";
import { getUnit, remainingDeployments } from "./query.js";

function acceptsOperator(
    field: BattlefieldState,
    definition: Deployable["definition"],
    destination: Destination,
): boolean {
    if (destination.direction === null) {
        return false;
    }

    const { map } = field;
    const site = get(map, destination.tile)?.state;
    if (
        definition.deployable.placement === "RANGED" &&
        site?.elevation === "LOWLAND" &&
        site.placement === "MELEE"
    ) {
        // 卫戍允许远程干员下地，其他落格限制仍在目标格上求值。
        const [column, row] = destination.tile;
        const tiles = map.tiles.replace(row * map.columns + column, { ...site, placement: "ALL" });
        field = { ...field, map: { ...map, tiles } };
    }

    return canPlace(field, definition, destination, null);
}

export function canPlaceOperator(board: State, chess: Chess, destination: Destination): boolean {
    const { card } = chess.operator;

    return (
        remainingDeployments(board) >= card.definition.slot &&
        acceptsOperator(board.battlefield, card.unitDefinition, destination)
    );
}

export function acceptsPlacement(
    board: State,
    placement: Placement,
    owner: Placement | null,
): boolean {
    const unit = getUnit(board, placement);
    // 在换位后的场地复核，受检单位不能占住自己的目标格。
    const field = remove(board.battlefield, placement.ref);

    return owner
        ? canPlace(field, unit.definition, unit.occupancy, getUnit(board, owner))
        : acceptsOperator(field, unit.definition, unit.occupancy);
}

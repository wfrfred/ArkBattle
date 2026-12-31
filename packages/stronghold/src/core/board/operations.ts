import { createBattleState } from "arkbattle/core/battle/state.js";
import * as units from "arkbattle/core/battlefield/unit.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { Tile, type TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { Hooks } from "arkbattle/core/hook.js";
import { hasFacing } from "arkbattle/core/unit/capability/facing/index.js";
import type { Initial } from "arkbattle/core/unit/capability/occupancy/index.js";
import { initialize, ref, type Unit } from "arkbattle/core/unit/index.js";
import type { Deployable } from "arkbattle/core/unit/capability/deployable/index.js";
import type { Chess } from "../chess/chess.js";
import type { Equipment } from "../equipment/equipment.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import type { FormationUnit, Placement, State } from "./board.js";
import { getCard } from "./query.js";

export function addChess(board: State, item: Chess): State {
    return { ...board, chess: board.chess.add(item.ref, item), nextChessId: board.nextChessId + 1 };
}

export function addEquipment(board: State, item: Equipment): State {
    return {
        ...board,
        equipment: board.equipment.add(item.ref, item),
        nextEquipmentId: board.nextEquipmentId + 1,
    };
}

export function removeChess(board: State, chess: Ref<Chess>): State {
    function belongsToChess(unit: FormationUnit): boolean {
        return (unit.type === "OPERATOR" ? unit.chess : unit.owner) === chess;
    }

    const { bench, placements } = board;

    return {
        ...removeFromField(
            board,
            placements.filter(({ unit }) => belongsToChess(unit)),
        ),
        chess: board.chess.remove(chess),
        bench: bench.some((unit) => unit && belongsToChess(unit))
            ? bench.map((unit) => (unit && belongsToChess(unit) ? null : unit))
            : bench,
    };
}

export function removeEquipment(board: State, item: Ref<Equipment>): State {
    const index = board.backpack.indexOf(item);
    const next = replaceIn(board, ["equipment"], board.equipment.remove(item));

    return index < 0 ? next : replaceIn(next, ["backpack", index], null);
}

export function placeChess(board: State, chess: Ref<Chess>): State {
    const index = board.bench.lastIndexOf(null);

    return index < 0 ? board : replaceIn(board, ["bench", index], { type: "OPERATOR", chess });
}

export function placeEquipment(board: State, item: Ref<Equipment>): State {
    const index = board.backpack.indexOf(null);

    return index < 0 ? board : replaceIn(board, ["backpack", index], item);
}

export function placeOnField(
    board: State,
    unit: FormationUnit,
    destination: Initial,
): { readonly board: State; readonly placement: Placement } {
    const battle = createBattleState(board.battlefield, {
        nextUnitId: board.nextUnitId,
        nextEffectId: 0,
        nextProjectileId: 0,
        rngState: 0,
    });
    const tile: TilePosition = [...destination.tile];
    const { state, value } = initialize(battle, {
        definition: getCard(board, unit).unitDefinition,
        position: Tile.center(tile),
        initial: {
            facing: { direction: destination.direction === "LEFT" ? "LEFT" : "RIGHT" },
            occupancy: { tile, direction: destination.direction },
        },
        hooks: Hooks.empty(),
    });
    const placement: Placement = { unit, ref: ref(value) };

    // 整备只登记空间占用，玩家单位在实际战斗入场时才触发 entered。
    return {
        board: {
            ...board,
            battlefield: units.add(board.battlefield, value),
            placements: [...board.placements, placement],
            nextUnitId: state.execution.nextUnitId,
        },
        placement,
    };
}

export function removeFromField(board: State, removed: readonly Placement[]): State {
    if (!removed.length) {
        return board;
    }

    let { battlefield } = board;

    for (const placement of removed) {
        battlefield = units.remove(battlefield, placement.ref);
    }

    return {
        ...board,
        battlefield,
        placements: board.placements.filter((item) => !removed.includes(item)),
    };
}

function relocate(unit: Unit & Deployable, { tile, direction }: Initial): Unit & Deployable {
    if (hasFacing(unit)) {
        unit = replaceIn(unit, ["facing", "direction"], direction === "LEFT" ? "LEFT" : "RIGHT");
    }

    return {
        ...unit,
        position: Tile.center(tile),
        occupancy: { ...unit.occupancy, tile, direction },
    };
}

export function moveOnField(
    board: State,
    source: Unit & Deployable,
    destination: Initial,
    displaced: (Unit & Deployable) | undefined,
): State {
    const changes = [
        relocate(source, { tile: [...destination.tile], direction: destination.direction }),
    ];
    if (displaced) {
        changes.push(
            relocate(displaced, {
                tile: source.occupancy.tile,
                direction: displaced.occupancy.direction,
            }),
        );
    }

    return { ...board, battlefield: units.update(board.battlefield, changes) };
}

export function setDeploymentLimit(
    match: MatchState,
    player: Ref<PlayerState>,
    limit: number,
): MatchState {
    assertNonnegativeSafeInteger(limit, "deployment limit");

    return replaceIn(match, ["players", player.index, "board", "deploymentLimit"], limit);
}

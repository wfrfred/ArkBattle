import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { releaseTargets } from "../effects.js";
import type { Equipment } from "../equipment/equipment.js";
import { restoreEquipment } from "../equipment/merge.js";
import { reconcileFormation } from "../formation/summons.js";
import type { FormationEntry, Placement } from "../formation/formation.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import type { Chess, ChessDefinition, ChessId } from "./chess.js";

export function createChess(state: PlayerState, definition: ChessDefinition): Chess {
    assertNonnegativeSafeInteger(definition.equipmentSlots, "equipment slots");
    assertNonnegativeSafeInteger(definition.sellPrice, "sell price");
    return {
        id: state.inventory.nextChessId as ChessId,
        definition,
        equipment: new Array<null>(definition.equipmentSlots).fill(null),
        sellPrice: definition.sellPrice,
        progress: new Map(),
    };
}

export function insert(state: PlayerState, item: Chess, placement?: Placement): PlayerState {
    const { inventory, formation } = state;
    const entry: FormationEntry = { type: "OPERATOR", chess: item.id };
    const slot = formation.bench.lastIndexOf(null);
    let next = formation;
    let pending = inventory.pending;
    if (placement) {
        const id = formation.nextPlacementId as Placement["id"];
        next = {
            ...formation,
            nextPlacementId: id + 1,
            placements: [...formation.placements, { ...placement, id, entry }],
        };
    } else if (slot >= 0) {
        const bench = formation.bench.slice();
        bench[slot] = entry;
        next = { ...formation, bench };
    } else {
        pending = [...pending, item.id];
    }
    return {
        ...state,
        formation: next,
        inventory: {
            ...inventory,
            pending,
            chess: new Map(inventory.chess).set(item.id, item),
            nextChessId: item.id + 1,
        },
    };
}

export function removeFromInventory(
    state: PlayerState,
    ids: ReadonlySet<ChessId>,
    product?: ChessId,
): PlayerState {
    const { formation, inventory } = state;
    const chess = new Map(inventory.chess);
    for (const id of ids) {
        chess.delete(id);
    }
    function removed(entry: FormationEntry): boolean {
        return ids.has(entry.type === "OPERATOR" ? entry.chess : entry.owner);
    }
    return {
        ...state,
        inventory: {
            ...inventory,
            chess,
            pending: inventory.pending.filter((item) => typeof item !== "number" || !ids.has(item)),
        },
        formation: {
            ...formation,
            bench: formation.bench.map((entry) => (entry && removed(entry) ? null : entry)),
            placements: formation.placements.filter(({ entry }) => !removed(entry)),
        },
        effects: releaseTargets(state.effects, ids, product),
        choices: state.choices.filter(
            (choice) => choice.type !== "REPLACEMENT" || !ids.has(choice.chess),
        ),
    };
}

export function reclaimEquipment(
    match: MatchState,
    player: PlayerIndex,
    materials: readonly Chess[],
): MatchState {
    match = reconcileFormation(match, player);
    const items = materials.flatMap((item) =>
        item.equipment.filter((value): value is Equipment => value !== null),
    );
    for (const item of items) {
        match = restoreEquipment(match, player, item);
    }
    return match;
}

export function setSellPrice(
    match: MatchState,
    player: PlayerIndex,
    id: ChessId,
    price: number,
): MatchState {
    assertNonnegativeSafeInteger(price, "sell price");
    const item = match.players[player]?.inventory.chess.get(id);
    if (!item || item.sellPrice === price) {
        return match;
    }
    return updatePlayer(match, player, (state) => ({
        ...state,
        inventory: {
            ...state.inventory,
            chess: new Map(state.inventory.chess).set(id, { ...item, sellPrice: price }),
        },
    }));
}

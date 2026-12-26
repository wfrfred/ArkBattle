import { refill } from "../chess/pending.js";
import { type MatchState, updatePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { EquipmentDefinition, EquipmentId } from "./equipment.js";
import { availableEquipment, invalidateReplacements, setSlot, store } from "./inventory.js";
import { mergeEquipment } from "./merge.js";

export function acquireEquipment(
    match: MatchState,
    player: PlayerIndex,
    definition: EquipmentDefinition,
): MatchState {
    const state = match.players[player];
    if (!state || state.eliminatedRound !== null) {
        return match;
    }
    const id = state.inventory.nextEquipmentId as EquipmentId;
    const acquired = updatePlayer(match, player, (current) => ({
        ...current,
        inventory: store({ ...current.inventory, nextEquipmentId: id + 1 }, { id, definition }),
        roundStats: {
            ...current.roundStats,
            chessGained: current.roundStats.chessGained + 1,
        },
    }));
    return refill(mergeEquipment(acquired, player, id), player);
}

export function upgradeEquipment(
    match: MatchState,
    player: PlayerIndex,
    equipment: EquipmentId,
): MatchState {
    const inventory = match.players[player]?.inventory;
    if (!inventory) {
        return match;
    }
    const source = availableEquipment(inventory).find((entry) => entry.item.id === equipment);
    const definition = source?.item.definition.upgrade;
    if (!source || !definition) {
        return match;
    }
    const id = inventory.nextEquipmentId as EquipmentId;
    const upgraded = updatePlayer(match, player, (state) => ({
        ...invalidateReplacements(state, equipment),
        inventory: {
            ...setSlot(inventory, source.chess, source.slot, { id, definition }),
            nextEquipmentId: id + 1,
        },
    }));
    return refill(mergeEquipment(upgraded, player, id), player);
}

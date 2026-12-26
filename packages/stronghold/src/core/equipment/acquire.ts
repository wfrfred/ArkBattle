import { refill } from "../chess/pending.js";
import { type MatchState, updatePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { EquipmentDefinition, EquipmentId } from "./equipment.js";
import {
    availableEquipment,
    createEquipment,
    invalidateReplacements,
    setSlot,
    store,
} from "./inventory.js";
import { mergeEquipment } from "./merge.js";

export function acquireEquipment(
    match: MatchState,
    player: PlayerIndex,
    definition: EquipmentDefinition,
): MatchState {
    const state = match.players[player];
    if (state?.eliminatedRound !== null) {
        return match;
    }

    const { inventory, item } = createEquipment(state.inventory, definition);
    const acquired = updatePlayer(match, player, (current) => ({
        ...current,
        inventory: store(inventory, item),
        roundStats: {
            ...current.roundStats,
            chessGained: current.roundStats.chessGained + 1,
        },
    }));

    return refill(mergeEquipment(acquired, player, item.id), player);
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

    const upgraded = createEquipment(inventory, definition);
    const next = updatePlayer(match, player, (state) => ({
        ...invalidateReplacements(state, equipment),
        inventory: setSlot(upgraded.inventory, source.chess, source.slot, upgraded.item),
    }));

    return refill(mergeEquipment(next, player, upgraded.item.id), player);
}

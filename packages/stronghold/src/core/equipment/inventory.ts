import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import type { ChessId, InventoryState } from "../chess/chess.js";
import { type MatchState, updatePlayer } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Equipment, EquipmentContext, EquipmentId } from "./equipment.js";

export interface EquipmentLocation {
    readonly chess: ChessId | null;
    readonly slot: number;
    readonly item: Equipment;
}

export function availableEquipment(inventory: InventoryState): EquipmentLocation[] {
    const result: EquipmentLocation[] = [];
    inventory.equipment.forEach((item, slot) => {
        if (item) {
            result.push({ chess: null, slot, item });
        }
    });
    const carriers = [...inventory.chess.values()].sort((a, b) => a.id - b.id);
    for (const carrier of carriers) {
        if (inventory.pending.includes(carrier.id)) {
            continue;
        }
        carrier.equipment.forEach((item, slot) => {
            if (item) {
                result.push({ chess: carrier.id, slot, item });
            }
        });
    }
    return result;
}

export function locateEquipment(
    match: MatchState,
    { player, chess, equipment }: EquipmentContext,
): EquipmentLocation | undefined {
    const inventory = match.players[player]?.inventory;
    if (!inventory || (chess !== null && inventory.pending.includes(chess))) {
        return undefined;
    }
    const slots = chess === null ? inventory.equipment : inventory.chess.get(chess)?.equipment;
    const slot = slots?.findIndex((item) => item?.id === equipment) ?? -1;
    const item = slots?.[slot];
    return item ? { chess, slot, item } : undefined;
}

export function equipmentProgress(match: MatchState, context: EquipmentContext): number {
    return locateEquipment(match, context)?.item.progress ?? 0;
}

export function setEquipmentProgress(
    match: MatchState,
    context: EquipmentContext,
    progress: number,
): MatchState {
    assertFiniteNumber(progress, "equipment progress");
    const source = locateEquipment(match, context);
    if (!source || (source.item.progress ?? 0) === progress) {
        return match;
    }
    return updatePlayer(match, context.player, (state) => ({
        ...state,
        inventory: setSlot(state.inventory, source.chess, source.slot, {
            ...source.item,
            progress,
        }),
    }));
}

export function setSlot(
    inventory: InventoryState,
    chess: ChessId | null,
    slot: number,
    item: Equipment | null,
): InventoryState {
    if (chess === null) {
        const equipment = inventory.equipment.slice();
        equipment[slot] = item;
        return { ...inventory, equipment };
    }
    const carrier = inventory.chess.get(chess)!;
    const equipment = carrier.equipment.slice();
    equipment[slot] = item;
    return {
        ...inventory,
        chess: new Map(inventory.chess).set(chess, { ...carrier, equipment }),
    };
}

export function store(inventory: InventoryState, item: Equipment): InventoryState {
    const slot = inventory.equipment.indexOf(null);
    return slot < 0
        ? { ...inventory, pending: [...inventory.pending, item] }
        : setSlot(inventory, null, slot, item);
}

export function invalidateReplacements(state: PlayerState, ...removed: EquipmentId[]): PlayerState {
    const choices = state.choices.filter(
        (choice) =>
            choice.type !== "REPLACEMENT" ||
            (!removed.includes(choice.equipment) && !removed.includes(choice.previous)),
    );
    return choices.length === state.choices.length ? state : { ...state, choices };
}

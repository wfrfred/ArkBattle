import type { InventoryState } from "../chess/chess.js";
import type { PlayerState } from "../player.js";
import type { Equipment, EquipmentDefinition, EquipmentId } from "./equipment.js";

function takeMaterial(
    inventory: InventoryState,
    definition: EquipmentDefinition,
): InventoryState | undefined {
    const matches = (item: Equipment | null) => item?.definition.id === definition.id;
    const slot = inventory.equipment.findIndex(matches);
    if (slot >= 0) {
        const equipment = inventory.equipment.slice();
        equipment[slot] = null;
        return { ...inventory, equipment };
    }

    for (const chess of inventory.chess.values()) {
        const worn = chess.equipment.findIndex(matches);
        if (worn >= 0) {
            const equipment = chess.equipment.slice();
            equipment[worn] = null;
            return {
                ...inventory,
                chess: new Map(inventory.chess).set(chess.id, { ...chess, equipment }),
            };
        }
    }
    return undefined;
}

function store(inventory: InventoryState, item: Equipment): InventoryState {
    const nextEquipmentId = item.id + 1;
    const slot = inventory.equipment.indexOf(null);
    if (slot < 0) {
        return { ...inventory, nextEquipmentId, pending: [...inventory.pending, item] };
    }

    const equipment = inventory.equipment.slice();
    equipment[slot] = item;
    return { ...inventory, nextEquipmentId, equipment };
}

export function acquireEquipment(
    player: PlayerState,
    definition: EquipmentDefinition,
): PlayerState {
    const { inventory, roundStats } = player;
    const item = { id: inventory.nextEquipmentId as EquipmentId, definition };
    if (definition.upgrade) {
        const remaining = takeMaterial(inventory, definition);
        if (remaining) {
            const product = { id: (item.id + 1) as EquipmentId, definition: definition.upgrade };
            const next = {
                ...player,
                inventory: store(remaining, product),
                roundStats: { ...roundStats, equipmentMerges: roundStats.equipmentMerges + 1 },
            };
            return next.strategy.onEquipmentMerged?.(next, product) ?? next;
        }
    }
    return { ...player, inventory: store(inventory, item) };
}

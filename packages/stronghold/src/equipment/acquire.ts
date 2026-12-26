import type { PlayerState } from "../player.js";
import type { EquipmentDefinition, EquipmentId } from "./equipment.js";

export function acquireEquipment(
    player: PlayerState,
    definition: EquipmentDefinition,
): PlayerState {
    const { inventory } = player;
    const id = inventory.nextEquipmentId as EquipmentId;
    const item = { id, definition };
    const equipment = inventory.equipment.slice();
    const slot = equipment.indexOf(null);
    if (slot < 0) {
        return player;
    }
    equipment[slot] = item;

    return {
        ...player,
        inventory: { ...inventory, equipment, nextEquipmentId: id + 1 },
    };
}

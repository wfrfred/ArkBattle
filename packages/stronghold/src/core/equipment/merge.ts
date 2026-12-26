import { dispatch } from "../hook.js";
import { type MatchState, updatePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { Equipment, EquipmentId, EquipmentMergedContext, Recipe } from "./equipment.js";
import {
    availableEquipment,
    type EquipmentLocation,
    invalidateReplacements,
    setSlot,
    store,
} from "./inventory.js";

function findPair(
    item: Equipment,
    available: readonly EquipmentLocation[],
    recipes: readonly Recipe[],
): { recipe: Recipe; partner: EquipmentLocation } | undefined {
    const { id, upgrade } = item.definition;
    const find = (material: string) =>
        available.find(
            (entry) => entry.item.id !== item.id && entry.item.definition.id === material,
        );
    for (const recipe of recipes) {
        const [a, b] = recipe.materials;
        const partner = id === a ? find(b) : id === b ? find(a) : undefined;
        if (partner) {
            return { recipe, partner };
        }
    }
    const partner = upgrade && find(id);
    if (upgrade && partner) {
        return { recipe: { materials: [id, id], product: upgrade }, partner };
    }
    return undefined;
}

export function mergeEquipment(
    match: MatchState,
    player: PlayerIndex,
    id: EquipmentId,
): MatchState {
    for (;;) {
        const { inventory, roundStats, strategy } = match.players[player]!;
        const available = availableEquipment(inventory);
        const source = available.find((entry) => entry.item.id === id);
        // Only the current delivery may participate before leaving overflow.
        const item =
            source?.item ??
            inventory.pending.find(
                (entry): entry is Equipment => typeof entry !== "number" && entry.id === id,
            );
        const pair = item && findPair(item, available, match.definition.recipes ?? []);
        if (!item || !pair) {
            return match;
        }
        const { recipe, partner } = pair;
        const remaining = setSlot(inventory, partner.chess, partner.slot, null);
        const consumed = source
            ? setSlot(remaining, source.chess, source.slot, null)
            : { ...remaining, pending: remaining.pending.filter((entry) => entry !== item) };
        const product = {
            id: inventory.nextEquipmentId as EquipmentId,
            definition: recipe.product,
        };
        const same = recipe.materials[0] === recipe.materials[1];
        const upgraded = recipe.upgrade ?? same;
        const equipmentMerges = roundStats.equipmentMerges + 1;
        const equipmentUpgrades = roundStats.equipmentUpgrades + Number(upgraded);
        const context: EquipmentMergedContext = {
            player,
            kind: same ? "SAME" : "FUSION",
            recipe,
            materials:
                recipe.materials[0] === partner.item.definition.id
                    ? [partner.item, item]
                    : [item, partner.item],
            product,
            upgraded,
            ordinal: equipmentMerges,
            upgradeOrdinal: upgraded ? equipmentUpgrades : null,
        };
        const merged = updatePlayer(match, player, (state) => ({
            ...invalidateReplacements(state, item.id, partner.item.id),
            inventory: store({ ...consumed, nextEquipmentId: product.id + 1 }, product),
            roundStats: { ...roundStats, equipmentMerges, equipmentUpgrades },
        }));
        match = dispatch(merged, strategy.definition.hooks?.equipmentMerged, context);
        id = product.id;
    }
}

export function restoreEquipment(
    match: MatchState,
    player: PlayerIndex,
    item: Equipment,
): MatchState {
    const inventory = match.players[player]?.inventory;
    if (!inventory || availableEquipment(inventory).some((entry) => entry.item.id === item.id)) {
        return match;
    }
    const pending = inventory.pending.find(
        (entry): entry is Equipment => typeof entry !== "number" && entry.id === item.id,
    );
    if (pending && !inventory.equipment.includes(null)) {
        return match;
    }
    const remaining = pending
        ? { ...inventory, pending: inventory.pending.filter((entry) => entry !== pending) }
        : inventory;
    const restored = updatePlayer(match, player, (state) => ({
        ...invalidateReplacements(state, item.id),
        inventory: store(remaining, pending ?? item),
    }));
    return mergeEquipment(restored, player, item.id);
}

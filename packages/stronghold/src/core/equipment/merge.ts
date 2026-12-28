import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { InventoryState } from "../chess/chess.js";
import { dispatch } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { releaseEquipment } from "../pool/operations.js";
import {
    upgradeInput,
    type Equipment,
    type EquipmentDefinitionId,
    type EquipmentId,
    type EquipmentMergedContext,
    type Recipe,
} from "./equipment.js";
import {
    accessibleEquipment,
    createEquipment,
    type EquipmentLocation,
    invalidateReplacements,
    setSlot,
    store,
} from "./inventory.js";

function findPair(
    item: Equipment,
    available: readonly EquipmentLocation[],
    recipes: readonly Recipe[],
) {
    const { id } = item.form;
    const find = (material: EquipmentDefinitionId) =>
        available.find((entry) => entry.item.id !== item.id && entry.item.form.id === material);

    for (const recipe of recipes) {
        const [a, b] = recipe.materials;
        if (id !== a && id !== b) {
            continue;
        }

        const partner = find(id === a ? b : a);
        if (partner) {
            return { partner, product: recipe.product, upgrade: recipe.upgrade, first: id === a };
        }
    }

    const upgrade = upgradeInput(item);
    const partner = upgrade && find(id);

    return upgrade && partner ? { partner, product: upgrade, upgrade: true, first: false } : null;
}

function pendingEquipment(inventory: InventoryState, id: EquipmentId) {
    for (const entry of inventory.pending) {
        if (entry.type === "EQUIPMENT" && entry.item.id === id) {
            return entry;
        }
    }

    return undefined;
}

export function mergeEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    id: EquipmentId,
): MatchState {
    while (player.get(match)!.eliminatedRound === null) {
        const { inventory, roundStats, strategy } = player.get(match)!;
        const available = accessibleEquipment(inventory);
        const source = available.find((entry) => entry.item.id === id);
        const pending = source ? undefined : pendingEquipment(inventory, id);
        const item = source?.item ?? pending?.item;
        const pair = item && findPair(item, available, match.definition.recipes);
        if (!item || !pair) {
            return match;
        }

        const { partner, upgrade } = pair;
        const remaining = setSlot(inventory, partner.chess, partner.slot, null);
        const consumed = source
            ? setSlot(remaining, source.chess, source.slot, null)
            : { ...remaining, pending: remaining.pending.filter((entry) => entry !== pending) };
        const { item: product, inventory: next } = createEquipment(consumed, pair.product, "GRANT");
        const equipmentMerges = roundStats.equipmentMerges + 1;
        const equipmentUpgrades = roundStats.equipmentUpgrades + Number(upgrade);
        const context: EquipmentMergedContext = {
            player,
            materials: pair.first ? [item, partner.item] : [partner.item, item],
            product,
            ordinal: equipmentMerges,
            upgradeOrdinal: upgrade ? equipmentUpgrades : null,
        };
        const released = releaseEquipment(match, context.materials);
        const merged = replaceIn(released, ["players", player.index], {
            ...invalidateReplacements(player.get(released)!, item.id, partner.item.id),
            inventory: store(next, product),
            roundStats: { ...roundStats, equipmentMerges, equipmentUpgrades },
        });
        match = dispatch(merged, strategy.definition.hooks?.equipmentMerged, context);
        id = product.id;
    }

    return match;
}

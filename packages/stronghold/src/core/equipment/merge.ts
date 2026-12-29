import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { State as Board } from "../board/board.js";
import { addEquipment, removeEquipment } from "../board/operations.js";
import { findEquipment, locateChess, locateEquipment } from "../board/query.js";
import { notify } from "../hook.js";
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
import { equipmentMerged } from "./hook.js";
import {
    createEquipment,
    type Slot,
    invalidateReplacements,
    replaceSlot,
    store,
} from "./inventory.js";

interface Material {
    readonly item: Equipment;
    readonly location: Slot;
}

function availableMaterials(board: Board): Material[] {
    const materials: Material[] = [];

    for (const [index, reference] of board.backpack.entries()) {
        if (reference) {
            materials.push({
                item: board.equipment.get(reference)!,
                location: { type: "BACKPACK", index },
            });
        }
    }
    for (const carrier of board.chess.values()) {
        if (locateChess(board, carrier.ref)?.type === "OVERFLOW") {
            continue;
        }

        for (const [slot, reference] of carrier.equipment.entries()) {
            if (reference) {
                materials.push({
                    item: board.equipment.get(reference)!,
                    location: { type: "EQUIPPED", chess: carrier.ref, slot },
                });
            }
        }
    }

    return materials;
}

function findPair(item: Equipment, available: readonly Material[], recipes: readonly Recipe[]) {
    const { id } = item.form;
    const find = (material: EquipmentDefinitionId) =>
        available.find((entry) => entry.item.ref !== item.ref && entry.item.form.id === material);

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

export function mergeEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    id: EquipmentId,
): MatchState {
    let item = findEquipment(player.get(match)!.board, id);

    while (item) {
        const self = player.get(match)!;
        const available = availableMaterials(self.board);
        const { ref } = item;
        const source = available.find((entry) => entry.item.ref === ref);
        if (!source && locateEquipment(self.board, item.ref)?.type !== "OVERFLOW") {
            return match;
        }

        const pair = findPair(item, available, match.definition.recipes);
        if (!pair) {
            return match;
        }

        const { partner, upgrade } = pair;
        const remaining = replaceSlot(self, partner.location, null);
        const consumed = source
            ? replaceSlot(remaining, source.location, null)
            : { ...remaining, board: removeEquipment(remaining.board, item.ref) };
        const product = createEquipment(consumed, pair.product, "GRANT");
        const roundMerges = consumed.equipment.roundMerges + 1;
        const roundUpgrades = consumed.equipment.roundUpgrades + Number(upgrade);
        const context: EquipmentMergedContext = {
            player,
            materials: pair.first ? [item, partner.item] : [partner.item, item],
            product,
            ordinal: roundMerges,
            upgradeOrdinal: upgrade ? roundUpgrades : null,
        };
        const released = releaseEquipment(match, context.materials);
        const updated = store(
            {
                ...invalidateReplacements(consumed, item.ref.id, partner.item.ref.id),
                board: addEquipment(consumed.board, product),
                equipment: { ...consumed.equipment, roundMerges, roundUpgrades },
            },
            product,
        );
        const merged = replaceIn(released, ["players", player.index], updated);
        match = notify(merged, equipmentMerged, context);
        item = product.ref.get(match);
    }

    return match;
}

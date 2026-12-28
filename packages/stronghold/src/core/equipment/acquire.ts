import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { refill } from "../chess/pending.js";
import type { Invocation } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import type { PlayerState } from "../player.js";
import { occupyEquipment, releaseEquipment } from "../pool/operations.js";
import type { EquipmentDefinition, EquipmentId, EquipmentSource } from "./equipment.js";
import {
    accessibleEquipment,
    createEquipment,
    invalidateReplacements,
    setSlot,
    store,
} from "./inventory.js";
import { mergeEquipment } from "./merge.js";

export function acquireEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    definition: EquipmentDefinition,
    source: EquipmentSource,
): MatchState {
    const state = player.get(match);
    if (state?.eliminatedRound !== null) {
        return match;
    }

    const { state: acquired, value: finish } = storeAcquiredEquipment(
        match,
        player,
        definition,
        source,
    );

    return finish(acquired);
}

export function storeAcquiredEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    definition: EquipmentDefinition,
    source: EquipmentSource,
): Result<Invocation> {
    const self = player.get(match)!;
    const { inventory, item } = createEquipment(self.inventory, definition, source);
    const acquired = replaceIn(match, ["players", player.index], {
        ...self,
        inventory: store(inventory, item),
        roundStats: {
            ...self.roundStats,
            chessGained: self.roundStats.chessGained + 1,
        },
    });

    return {
        state: occupyEquipment(acquired, [item]),
        value: (current) => refill(mergeEquipment(current, player, item.id), player),
    };
}

export function upgradeEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
): MatchState {
    const self = player.get(match);
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const { inventory } = self;
    const source = accessibleEquipment(inventory).find((entry) => entry.item.id === equipment);
    const definition = source?.item.definition.upgrade;
    if (!source || !definition) {
        return match;
    }

    const upgraded = createEquipment(inventory, definition, "GRANT");
    const released = releaseEquipment(match, [source.item]);
    const next = replaceIn(released, ["players", player.index], {
        ...invalidateReplacements(player.get(released)!, equipment),
        inventory: setSlot(upgraded.inventory, source.chess, source.slot, upgraded.item),
    });

    return refill(mergeEquipment(next, player, upgraded.item.id), player);
}

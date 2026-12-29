import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { refill } from "../chess/pending.js";
import type { Invocation } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import type { PlayerState } from "../player.js";
import { occupyEquipment, releaseEquipment } from "../pool/operations.js";
import { upgradeInput, type Input, type EquipmentId, type EquipmentSource } from "./equipment.js";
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
    input: Input,
    source: EquipmentSource,
): MatchState {
    const state = player.get(match);
    if (state?.eliminatedRound !== null) {
        return match;
    }

    const { state: acquired, value: finish } = storeAcquiredEquipment(match, player, input, source);

    return finish(acquired);
}

export function storeAcquiredEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    input: Input,
    source: EquipmentSource,
): Result<Invocation> {
    const self = player.get(match)!;
    const { inventory, item } = createEquipment(self.inventory, input, source);
    const acquired = store(
        {
            ...self,
            inventory,
            roundStats: {
                ...self.roundStats,
                chessGained: self.roundStats.chessGained + 1,
            },
        },
        item,
    );

    return {
        state: occupyEquipment(replaceIn(match, ["players", player.index], acquired), [item]),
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
    const input = source && upgradeInput(source.item);
    if (!source || !input) {
        return match;
    }

    const upgraded = createEquipment(inventory, input, "GRANT");
    const released = releaseEquipment(match, [source.item]);
    const updated = setSlot(
        { ...invalidateReplacements(self, equipment), inventory: upgraded.inventory },
        source.chess,
        source.slot,
        upgraded.item,
    );
    const next = replaceIn(released, ["players", player.index], updated);

    return refill(mergeEquipment(next, player, upgraded.item.id), player);
}

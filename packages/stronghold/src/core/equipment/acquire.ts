import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { addEquipment } from "../board/operations.js";
import type { Invocation } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import { refill } from "../overflow.js";
import type { PlayerState } from "../player.js";
import { occupyEquipment, releaseEquipment } from "../pool/operations.js";
import { upgradeInput, type Input, type EquipmentId, type EquipmentSource } from "./equipment.js";
import {
    createEquipment,
    findActiveEquipment,
    invalidateReplacements,
    replaceSlot,
    store,
} from "./inventory.js";
import { mergeEquipment } from "./merge.js";

export function acquireEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    input: Input,
    source: EquipmentSource,
): MatchState {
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
    const item = createEquipment(self, input, source);
    const acquired = store(
        {
            ...self,
            board: addEquipment(self.board, item),
            equipment: { ...self.equipment, roundGained: self.equipment.roundGained + 1 },
        },
        item,
    );

    return {
        state: occupyEquipment(replaceIn(match, ["players", player.index], acquired), [item]),
        value: (current) => refill(mergeEquipment(current, player, item.ref.id), player),
    };
}

export function upgradeEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
): MatchState {
    const self = player.get(match)!;
    const source = findActiveEquipment(self.board, equipment);
    const input = source && upgradeInput(source.item);
    if (!source || !input) {
        return match;
    }

    const upgraded = createEquipment(self, input, "GRANT");
    const released = releaseEquipment(match, [source.item]);
    const updated = replaceSlot(
        { ...invalidateReplacements(self, equipment), board: addEquipment(self.board, upgraded) },
        source.location,
        upgraded,
    );
    const next = replaceIn(released, ["players", player.index], updated);

    return refill(mergeEquipment(next, player, upgraded.ref.id), player);
}

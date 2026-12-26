import type { ChessId } from "../chess/chess.js";
import type { ChoiceId } from "../decision.js";
import { refill } from "../chess/pending.js";
import { editablePlayer, type MatchState, preparingPlayer, updatePlayer } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { EquipContext, EquipmentId, EquipmentReplacement } from "./equipment.js";
import { invalidateReplacements, locateEquipment, setSlot } from "./inventory.js";

function wear(
    match: MatchState,
    player: PlayerIndex,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number,
    confirmed?: EquipmentReplacement,
): MatchState {
    const { inventory, nextChoiceId } = match.players[player]!;
    const hand = inventory.equipment.findIndex((entry) => entry?.id === equipment);
    const item = inventory.equipment[hand];
    const previous = inventory.chess.get(chess)?.equipment[slot];
    if (
        !item ||
        !Number.isSafeInteger(slot) ||
        previous === undefined ||
        inventory.pending.includes(chess) ||
        (confirmed && previous?.id !== confirmed.previous)
    ) {
        return match;
    }
    const context: EquipContext = { player, equipment, chess, slot, item };
    const { canEquip, consumeOnEquip, requiresSlot, onEquip } = item.definition;
    if (canEquip && !canEquip(match, context)) {
        return match;
    }
    const useSlot = !consumeOnEquip || requiresSlot !== false;
    if (useSlot && previous && !confirmed) {
        const proposal: EquipmentReplacement = {
            type: "REPLACEMENT",
            id: nextChoiceId as ChoiceId,
            equipment,
            chess,
            slot,
            previous: previous.id,
        };
        return updatePlayer(match, player, (state) => ({
            ...state,
            nextChoiceId: nextChoiceId + 1,
            choices: [...state.choices, proposal],
        }));
    }

    const remaining = setSlot(inventory, null, hand, null);
    const worn = updatePlayer(match, player, (state) => ({
        ...state,
        inventory: useSlot
            ? setSlot(remaining, chess, slot, consumeOnEquip ? null : item)
            : remaining,
    }));
    return refill(onEquip ? onEquip(worn, context) : worn, player);
}

export function equip(
    match: MatchState,
    player: PlayerIndex,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number,
): MatchState {
    return editablePlayer(match, player) ? wear(match, player, equipment, chess, slot) : match;
}

export function confirmReplacement(
    match: MatchState,
    player: PlayerIndex,
    id: ChoiceId,
    accept: boolean,
): MatchState {
    const choice = preparingPlayer(match, player)?.choices[0];
    if (choice?.type !== "REPLACEMENT" || choice.id !== id || typeof accept !== "boolean") {
        return match;
    }
    const resolved = updatePlayer(match, player, (state) => ({
        ...state,
        choices: state.choices.slice(1),
    }));
    return accept
        ? wear(resolved, player, choice.equipment, choice.chess, choice.slot, choice)
        : resolved;
}

export function consumeEquipment(
    match: MatchState,
    player: PlayerIndex,
    equipment: EquipmentId,
    chess: ChessId | null,
): MatchState {
    const source = locateEquipment(match, { player, equipment, chess });
    if (!source) {
        return match;
    }
    const consumed = updatePlayer(match, player, (state) => ({
        ...invalidateReplacements(state, equipment),
        inventory: setSlot(state.inventory, chess, source.slot, null),
    }));
    return refill(consumed, player);
}

export function destroyEquipment(
    match: MatchState,
    player: PlayerIndex,
    equipment: EquipmentId,
): MatchState {
    return editablePlayer(match, player) ? consumeEquipment(match, player, equipment, null) : match;
}

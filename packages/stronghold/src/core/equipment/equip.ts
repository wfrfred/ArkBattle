import type { Ref } from "../common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { isPendingChess, type ChessId } from "../chess/chess.js";
import { refill } from "../chess/pending.js";
import { consumeDecision, currentDecision, type ChoiceId } from "../decision/decision.js";
import { editablePlayer, type MatchState, preparingPlayer } from "../match.js";
import type { PlayerState } from "../player.js";
import { releaseEquipment } from "../pool/operations.js";
import type {
    EquipContext,
    EquipmentContext,
    EquipmentId,
    EquipmentReplacement,
} from "./equipment.js";
import { invalidateReplacements, locateEquipment, setSlot } from "./inventory.js";

function wear(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number | null,
    confirmed: EquipmentId | null,
): MatchState {
    const self = player.get(match)!;
    const { inventory, nextChoiceId } = self;
    const source = locateEquipment(match, { player, equipment, chess: null });
    const carrier = inventory.chess.get(chess);
    if (!source || !carrier || isPendingChess(inventory, chess)) {
        return match;
    }

    const { item } = source;
    const { canEquip, usage, onEquip } = item.definition;
    const previous = slot === null ? null : carrier.equipment[slot];
    if (
        (usage === "CONSUME" ? slot !== null : !Number.isSafeInteger(slot)) ||
        previous === undefined ||
        (confirmed !== null && previous?.id !== confirmed)
    ) {
        return match;
    }

    const context: EquipContext = { player, chess, slot, item };
    if (canEquip && !canEquip(match, context)) {
        return match;
    }
    if (slot !== null && previous && confirmed === null) {
        const proposal: EquipmentReplacement = {
            type: "REPLACEMENT",
            id: nextChoiceId as ChoiceId,
            equipment,
            chess,
            slot,
            previous: previous.id,
        };

        return replaceIn(match, ["players", player.index], {
            ...self,
            nextChoiceId: nextChoiceId + 1,
            choices: [...self.choices, proposal],
        });
    }

    const remaining = setSlot(inventory, null, source.slot, null);
    const removed = previous ? [previous] : [];
    if (usage !== "WEAR") {
        removed.push(item);
    }

    const worn = replaceIn(
        releaseEquipment(match, removed),
        ["players", player.index, "inventory"],
        slot === null ? remaining : setSlot(remaining, chess, slot, usage === "WEAR" ? item : null),
    );

    return refill(onEquip ? onEquip(worn, context) : worn, player);
}

export function equip(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number | null,
): MatchState {
    return editablePlayer(match, player)
        ? wear(match, player, equipment, chess, slot, null)
        : match;
}

export function confirmReplacement(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChoiceId,
    accept: boolean,
): MatchState {
    const choice = preparingPlayer(match, player) && currentDecision(match, player);
    if (choice?.type !== "REPLACEMENT" || choice.id !== id || typeof accept !== "boolean") {
        return match;
    }

    const resolved = consumeDecision(match, player, choice, null);

    return accept
        ? wear(resolved, player, choice.equipment, choice.chess, choice.slot, choice.previous)
        : resolved;
}

export function consumeEquipment(match: MatchState, context: EquipmentContext): MatchState {
    const self = context.player.get(match);
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const source = locateEquipment(match, context);
    if (!source) {
        return match;
    }

    const { player, equipment, chess } = context;
    const consumed = replaceIn(match, ["players", player.index], {
        ...invalidateReplacements(self, equipment),
        inventory: setSlot(self.inventory, chess, source.slot, null),
    });

    return refill(releaseEquipment(consumed, [source.item]), player);
}

export function destroyEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
): MatchState {
    return editablePlayer(match, player)
        ? consumeEquipment(match, { player, equipment, chess: null })
        : match;
}

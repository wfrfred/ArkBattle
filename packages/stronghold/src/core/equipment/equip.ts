import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { removeEquipment } from "../board/operations.js";
import { findPlacedChess } from "../board/query.js";
import type { ChessId } from "../chess/chess.js";
import {
    consumeDecision,
    currentDecision,
    enqueueDecision,
    type ChoiceId,
} from "../decision/decision.js";
import type { MatchState } from "../match.js";
import { refill } from "../overflow.js";
import type { PlayerState } from "../player.js";
import { releaseEquipment } from "../pool/operations.js";
import type { EquipContext, EquipmentContext, EquipmentId } from "./equipment.js";
import {
    disableEquipment,
    findActiveEquipment,
    invalidateReplacements,
    replaceSlot,
    resolveEquipment,
} from "./inventory.js";

function wear(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number | null,
    confirmed: EquipmentId | null,
): MatchState {
    const self = player.get(match)!;
    const { board } = self;
    const source = findActiveEquipment(board, equipment);
    const carrier = findPlacedChess(board, chess)?.chess;
    if (source?.location.type !== "BACKPACK" || !carrier) {
        return match;
    }

    const { item } = source;
    const { canEquip, usage, onEquip } = item.form;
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
        return enqueueDecision(match, player, {
            type: "REPLACEMENT",
            equipment,
            chess,
            slot,
            previous: previous.id,
        });
    }

    const remaining =
        usage === "WEAR"
            ? replaceIn(board, ["backpack", source.location.index], null)
            : removeEquipment(board, item.ref);
    let updated = disableEquipment({ ...self, board: remaining }, item, null);
    const removed = previous ? [board.equipment.get(previous)!] : [];
    if (usage !== "WEAR") {
        removed.push(item);
    }

    if (slot !== null) {
        updated = replaceSlot(
            updated,
            { type: "EQUIPPED", chess: carrier.ref, slot },
            usage === "WEAR" ? item : null,
        );
    }

    const worn = replaceIn(releaseEquipment(match, removed), ["players", player.index], updated);

    return refill(onEquip ? onEquip(worn, context) : worn, player);
}

export function equip(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
    chess: ChessId,
    slot: number | null,
): MatchState {
    return wear(match, player, equipment, chess, slot, null);
}

export function confirmReplacement(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChoiceId,
    accept: boolean,
): MatchState {
    const choice = currentDecision(match, player);
    if (choice?.type !== "REPLACEMENT" || choice.id !== id || typeof accept !== "boolean") {
        return match;
    }

    const resolved = consumeDecision(match, player, choice, null);

    return accept
        ? wear(resolved, player, choice.equipment, choice.chess, choice.slot, choice.previous)
        : resolved;
}

export function consumeEquipment(match: MatchState, context: EquipmentContext): MatchState {
    const self = context.player.get(match)!;
    const source = resolveEquipment(match, context);
    if (!source) {
        return match;
    }

    const { player, equipment } = context;
    const updated = replaceSlot(invalidateReplacements(self, equipment), source.location, null);
    const consumed = replaceIn(match, ["players", player.index], updated);

    return refill(releaseEquipment(consumed, [source.item]), player);
}

export function destroyEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    equipment: EquipmentId,
): MatchState {
    return consumeEquipment(match, { player, equipment, chess: null });
}

import * as chess from "./chess/index.js";
import * as command from "./command.js";
import * as decision from "./decision/index.js";
import * as equipment from "./equipment/index.js";
import * as formation from "./formation/index.js";
import type { MatchState } from "./match.js";
import type { PlayerState } from "./player.js";
import type { Ref } from "./ref.js";
import { setReady } from "./round/operations.js";
import * as shop from "./shop/index.js";

export type PlayerInput =
    | { readonly type: "PURCHASE"; readonly position: shop.Position }
    | { readonly type: "REFRESH" }
    | { readonly type: "UPGRADE" }
    | {
          readonly type: "FREEZE";
          readonly positions: readonly shop.Position[];
          readonly frozen: boolean;
      }
    | { readonly type: "SELL"; readonly quote: chess.SaleQuote }
    | { readonly type: "MOVE"; readonly move: formation.FormationMove }
    | {
          readonly type: "EQUIP";
          readonly equipment: equipment.EquipmentId;
          readonly chess: chess.ChessId;
          readonly slot: number | null;
      }
    | { readonly type: "DESTROY_EQUIPMENT"; readonly equipment: equipment.EquipmentId }
    | {
          readonly type: "CONFIRM_REPLACEMENT";
          readonly choice: decision.ChoiceId;
          readonly accept: boolean;
      }
    | {
          readonly type: "CONFIRM_CHOICE";
          readonly choice: decision.ChoiceId;
          readonly option: string;
      }
    | { readonly type: "SELECT_SHARED"; readonly round: number; readonly option: string }
    | { readonly type: "USE_COMMAND"; readonly quote: command.CommandQuote }
    | { readonly type: "READY"; readonly ready: boolean };

function accepts(match: MatchState, player: Ref<PlayerState>, type: PlayerInput["type"]): boolean {
    const self = player.get(match);
    if (self?.eliminatedRound !== null) {
        return false;
    }

    const { phase } = match;
    if (phase.type === "SPECIAL_PREPARATION") {
        return type === "SELECT_SHARED" || type === "CONFIRM_CHOICE";
    }
    if (phase.type !== "PREPARATION" || phase.closing || type === "SELECT_SHARED") {
        return false;
    }
    if (phase.ready.has(player)) {
        return type === "READY";
    }

    return (
        self.choices.length === 0 ||
        type === "CONFIRM_CHOICE" ||
        type === "CONFIRM_REPLACEMENT" ||
        type === "USE_COMMAND"
    );
}

export function applyInput(
    match: MatchState,
    player: Ref<PlayerState>,
    input: PlayerInput,
): MatchState {
    if (!accepts(match, player, input.type)) {
        return match;
    }

    switch (input.type) {
        case "PURCHASE":
            return shop.purchase(match, player, input.position);

        case "REFRESH":
            return shop.manualRefresh(match, player);

        case "UPGRADE":
            return shop.upgrade(match, player);

        case "FREEZE":
            return shop.setFrozen(match, player, input.positions, input.frozen);

        case "SELL":
            return chess.sell(match, player, input.quote);

        case "MOVE":
            return formation.move(match, player, input.move);

        case "EQUIP":
            return equipment.equip(match, player, input.equipment, input.chess, input.slot);

        case "DESTROY_EQUIPMENT":
            return equipment.destroyEquipment(match, player, input.equipment);

        case "CONFIRM_REPLACEMENT":
            return equipment.confirmReplacement(match, player, input.choice, input.accept);

        case "CONFIRM_CHOICE":
            return decision.confirmChoice(match, player, input.choice, input.option);

        case "SELECT_SHARED":
            return decision.selectShared(match, player, input.round, input.option);

        case "USE_COMMAND":
            return command.useCommand(match, player, input.quote);

        case "READY":
            return setReady(match, player, input.ready);
    }
}

export function canPurchase(
    match: MatchState,
    player: Ref<PlayerState>,
    position: shop.Position,
): boolean {
    return accepts(match, player, "PURCHASE") && shop.canPurchase(match, player, position);
}

export function canManualRefresh(match: MatchState, player: Ref<PlayerState>): boolean {
    return accepts(match, player, "REFRESH") && shop.canManualRefresh(match, player);
}

export function canUpgrade(match: MatchState, player: Ref<PlayerState>): boolean {
    return accepts(match, player, "UPGRADE") && shop.canUpgrade(match, player);
}

export function previewMove(
    match: MatchState,
    player: Ref<PlayerState>,
    move: formation.FormationMove,
): formation.MovePreview | null {
    return accepts(match, player, "MOVE") ? formation.previewMove(match, player, move) : null;
}

export function quoteSale(
    match: MatchState,
    player: Ref<PlayerState>,
    id: chess.ChessId,
): chess.SaleQuote | null {
    return accepts(match, player, "SELL") ? chess.quoteSale(match, player, id) : null;
}

export function quoteCommand(
    match: MatchState,
    player: Ref<PlayerState>,
    target: command.CommandTarget,
): command.CommandQuote | null {
    return accepts(match, player, "USE_COMMAND")
        ? command.quoteCommand(match, player, target)
        : null;
}

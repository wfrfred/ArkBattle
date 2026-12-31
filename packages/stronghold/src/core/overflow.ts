import { replaceIn } from "arkbattle/core/common/object.js";
import { placeChess, removeEquipment } from "./board/operations.js";
import { overflowChess, overflowEquipment } from "./board/query.js";
import { enableChess, removeFromInventory } from "./chess/inventory.js";
import { preparePromotion, settlePromotion } from "./chess/promotion.js";
import { store } from "./equipment/inventory.js";
import { mergeEquipment } from "./equipment/merge.js";
import type { MatchState } from "./match.js";
import type { PlayerState } from "./player.js";
import { releaseEquipment, releaseOperators } from "./pool/operations.js";
import type { Ref } from "./ref.js";

export function refill(match: MatchState, player: Ref<PlayerState>): MatchState {
    for (;;) {
        const self = player.get(match)!;
        const { board } = self;
        if (board.bench.includes(null)) {
            const item = overflowChess(board).find(({ ref }) => !self.chess.acquiring.has(ref.id));
            if (item) {
                match = replaceIn(
                    match,
                    ["players", player.index, "board"],
                    placeChess(board, item.ref),
                );
                match = enableChess(match, item.ref);
                const promotion = preparePromotion(match, player, item.ref.id, "REFILL");
                if (promotion) {
                    match = settlePromotion(promotion);
                }

                continue;
            }
        }
        if (board.backpack.includes(null)) {
            const [item] = overflowEquipment(board);
            if (item) {
                match = replaceIn(match, ["players", player.index], store(self, item));
                match = mergeEquipment(match, player, item.ref.id);
                continue;
            }
        }

        return match;
    }
}

export function discardOverflow(match: MatchState, player: Ref<PlayerState>): MatchState {
    const { board } = player.get(match)!;
    const operators = overflowChess(board).toArray();
    const equipment = [...overflowEquipment(board)];
    if (!operators.length && !equipment.length) {
        return match;
    }

    for (const carrier of operators) {
        for (const item of carrier.equipment) {
            if (item) {
                equipment.push(board.equipment.get(item)!);
            }
        }
    }

    match = releaseOperators(match, player, operators);
    match = releaseEquipment(match, equipment);

    const ids = new Set(operators.map(({ ref }) => ref.id));
    const next = removeFromInventory(player.get(match)!, ids, null);
    const remaining = equipment.reduce(
        (state, item) => removeEquipment(state, item.ref),
        next.board,
    );

    return replaceIn(match, ["players", player.index], { ...next, board: remaining });
}

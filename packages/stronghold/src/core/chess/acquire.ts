import type { Ref } from "../ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { addEquipment } from "../board/operations.js";
import { findPlacedChess } from "../board/query.js";
import { memberships, type Covenant } from "../covenant/index.js";
import { createEquipment } from "../equipment/inventory.js";
import { repeatGain } from "../garrison/operations.js";
import { notify, type Invocation } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import { refill } from "../overflow.js";
import { occupyOperators } from "../pool/operations.js";
import type { PlayerState } from "../player.js";
import type { Chess, ChessId, Input } from "./chess.js";
import { operatorGained } from "./hook.js";
import { beginAcquisition, createChess, endAcquisition, insert } from "./inventory.js";
import { gainCount } from "./query.js";
import { preparePromotion, settlePromotion } from "./promotion.js";

export interface OperatorGainedContext {
    readonly player: Ref<PlayerState>;
    readonly chess: Chess;
    readonly ordinal: number;
    readonly covenants: readonly Covenant[];
}

export function storeAcquiredChess(
    match: MatchState,
    player: Ref<PlayerState>,
    input: Input,
): Result<Invocation> {
    return storeChess(match, player, createChess(match, player, input));
}

function storeChess(match: MatchState, player: Ref<PlayerState>, item: Chess): Result<Invocation> {
    const before = match;
    match = occupyOperators(match, player, [item]);
    const self = beginAcquisition(player.get(match)!, item.ref.id);
    const ordinal = self.chess.roundGained + 1;
    match = replaceIn(
        match,
        ["players", player.index],
        replaceIn(self, ["chess", "roundGained"], ordinal),
    );

    match = insert(match, item, null);
    const context: OperatorGainedContext = {
        player,
        chess: item,
        ordinal,
        covenants: memberships(match, player, item.ref.id),
    };

    return { state: match, value: (current) => finishGain(current, before, context) };
}

function finishGain(
    match: MatchState,
    before: MatchState,
    context: OperatorGainedContext,
): MatchState {
    const { player, chess: item } = context;
    const { id } = item.ref;
    let promotion = preparePromotion(match, player, id, "GAIN");
    if (!promotion) {
        const next = repeatGain(match, item.ref, gainCount(before, player, item));
        // 同步发放和补位都可能在获得特质执行期间凑齐材料。
        if (next !== match) {
            promotion = preparePromotion(next, player, id, "GAIN");
        }

        match = next;
    }

    if (promotion) {
        const { product } = promotion.context;
        context = {
            ...context,
            chess: product,
            covenants: memberships(promotion.state, player, product.ref.id),
        };
        match = settlePromotion(promotion);
    } else {
        const next = endAcquisition(player.get(match)!, id);
        match = replaceIn(match, ["players", player.index], next);
    }

    return notify(refill(match, player), operatorGained, context);
}

export function acquireChess(
    match: MatchState,
    player: Ref<PlayerState>,
    input: Input,
): MatchState {
    const { state, value: finish } = storeAcquiredChess(match, player, input);

    return finish(state);
}

export function copyChess(match: MatchState, player: Ref<PlayerState>, chess: ChessId): MatchState {
    let self = player.get(match)!;
    const original = findPlacedChess(self.board, chess)?.chess;
    if (!original) {
        return match;
    }

    const equipment = [];

    for (const item of original.equipment) {
        if (!item) {
            equipment.push(null);
            continue;
        }

        const copy = createEquipment(self, self.board.equipment.get(item)!, "GRANT");
        self = replaceIn(self, ["board"], addEquipment(self.board, copy));
        equipment.push(copy.ref);
    }

    const next = replaceIn(match, ["players", player.index], self);

    const { state, value: finish } = storeChess(next, player, {
        ...createChess(next, player, original),
        equipment,
    });

    return finish(state);
}

export function promoteChess(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: ChessId,
): MatchState {
    const promotion = preparePromotion(match, player, chess, "DIRECT");

    return promotion ? refill(settlePromotion(promotion), player) : match;
}

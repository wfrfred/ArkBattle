import { replaceIn } from "arkbattle/core/common/object.js";
import { gainCount, memberships, type Covenant } from "../covenant/index.js";
import { createEquipment } from "../equipment/inventory.js";
import { repeatGain } from "../garrison.js";
import { dispatch, type Invocation } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import { occupyOperators } from "../pool/operations.js";
import type { PlayerIndex } from "../player.js";
import {
    isPendingChess,
    resolveForm,
    type Chess,
    type ChessDefinition,
    type ChessFormKind,
    type ChessId,
} from "./chess.js";
import { beginAcquisition, createChess, endAcquisition, insert } from "./inventory.js";
import { refill } from "./pending.js";
import { preparePromotion, settlePromotion } from "./promotion.js";

export interface OperatorGainedContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly ordinal: number;
    readonly covenants: readonly Covenant[];
}

export function storeAcquiredChess(
    match: MatchState,
    player: PlayerIndex,
    definition: ChessDefinition,
    form: ChessFormKind,
): Result<Invocation> {
    return storeChess(
        match,
        player,
        createChess(match.players[player]!, definition, resolveForm(definition, form)),
    );
}

function storeChess(match: MatchState, player: PlayerIndex, item: Chess): Result<Invocation> {
    const before = match;
    match = occupyOperators(match, player, [item]);
    const self = match.players[player]!;
    const { roundStats } = self;
    const ordinal = roundStats.acquired + 1;
    match = replaceIn(match, ["players", player], {
        ...beginAcquisition(insert(self, item, null), item.id),
        roundStats: {
            ...roundStats,
            acquired: ordinal,
            chessGained: roundStats.chessGained + 1,
        },
    });

    const context: OperatorGainedContext = {
        player,
        chess: item,
        ordinal,
        covenants: memberships(match, player, item.id),
    };

    return { state: match, value: (current) => finishGain(current, before, context) };
}

function finishGain(
    match: MatchState,
    before: MatchState,
    context: OperatorGainedContext,
): MatchState {
    const { player, chess: item } = context;
    const { strategy, eliminatedRound } = match.players[player]!;
    if (eliminatedRound !== null) {
        return match;
    }

    let promotion = preparePromotion(match, player, item.id, "GAIN");
    if (!promotion) {
        const next = repeatGain(match, player, item.id, gainCount(before, player, item));
        // 同步发放和补位都可能在获得特质执行期间凑齐材料。
        if (next !== match) {
            promotion = preparePromotion(next, player, item.id, "GAIN");
        }

        match = next;
    }

    if (promotion) {
        const { product } = promotion.context;
        context = {
            ...context,
            chess: product,
            covenants: memberships(promotion.state, player, product.id),
        };
        match = settlePromotion(promotion);
    } else {
        const next = endAcquisition(match.players[player]!, item.id);
        match = replaceIn(match, ["players", player], next);
    }

    return dispatch(refill(match, player), strategy.definition.hooks?.operatorGained, context);
}

export function acquireChess(
    match: MatchState,
    player: PlayerIndex,
    definition: ChessDefinition,
    form: ChessFormKind,
): MatchState {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return match;
    }

    const { state, value: finish } = storeAcquiredChess(match, player, definition, form);

    return finish(state);
}

export function copyChess(match: MatchState, player: PlayerIndex, chess: ChessId): MatchState {
    const self = match.players[player];
    const original = self?.inventory.chess.get(chess);
    if (self?.eliminatedRound !== null || !original || isPendingChess(self.inventory, chess)) {
        return match;
    }

    let { inventory } = self;
    const equipment = original.equipment.map((item) => {
        if (!item) {
            return null;
        }

        const copy = createEquipment(inventory, item.definition, "GRANT");
        inventory = copy.inventory;

        return copy.item;
    });
    const next = replaceIn(match, ["players", player, "inventory"], inventory);

    const { state, value: finish } = storeChess(next, player, {
        ...createChess(self, original.definition, original.form),
        equipment,
    });

    return finish(state);
}

export function promoteChess(match: MatchState, player: PlayerIndex, chess: ChessId): MatchState {
    const promotion = preparePromotion(match, player, chess, "DIRECT");

    return promotion ? refill(settlePromotion(promotion), player) : match;
}

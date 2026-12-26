import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { activeCovenants, memberships, type Covenant } from "../covenant/index.js";
import { createEquipment } from "../equipment/inventory.js";
import { repeatGain } from "../garrison.js";
import { dispatch } from "../hook.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { isPendingChess, type Chess, type ChessDefinition, type ChessId } from "./chess.js";
import { createChess, insert } from "./inventory.js";
import { refill } from "./pending.js";
import { promote } from "./promotion.js";

export interface OperatorGainedContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly ordinal: number;
    readonly covenants: readonly Covenant[];
}

function gainCount(match: MatchState, player: PlayerIndex, chess: ChessId): number {
    let count = 1;

    for (const covenant of activeCovenants(match, player)) {
        for (const resolve of covenant.definition.contributions?.gainCount ?? []) {
            const value = resolve(match, { player, chess, covenant });
            assertNonnegativeSafeInteger(value, "gain count");
            count = Math.max(count, value);
        }
    }

    return count;
}

function receive(match: MatchState, player: PlayerIndex, item: Chess): MatchState {
    const { strategy, roundStats } = match.players[player]!;
    const ordinal = roundStats.acquired + 1;
    match = updatePlayer(match, player, (state) => {
        const next = insert(state, item, null);

        return {
            ...next,
            inventory: {
                ...next.inventory,
                acquiring: new Set(next.inventory.acquiring).add(item.id),
            },
            roundStats: {
                ...roundStats,
                acquired: ordinal,
                chessGained: roundStats.chessGained + 1,
            },
        };
    });
    const context: OperatorGainedContext = {
        player,
        chess: item,
        ordinal,
        covenants: memberships(match, player, item.id),
    };
    match = repeatGain(match, player, item.id, gainCount(match, player, item.id));
    match = updatePlayer(match, player, (self) => {
        const acquiring = new Set(self.inventory.acquiring);
        acquiring.delete(item.id);

        return { ...self, inventory: { ...self.inventory, acquiring } };
    });
    match = refill(promote(match, player, item.id, "GAIN"), player);

    return dispatch(match, strategy.definition.hooks?.operatorGained, context);
}

export function acquireChess(
    match: MatchState,
    player: PlayerIndex,
    definition: ChessDefinition,
): MatchState {
    const self = match.players[player];
    if (self?.eliminatedRound !== null) {
        return match;
    }

    return receive(match, player, createChess(self, definition));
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

        const copy = createEquipment(inventory, item.definition);
        inventory = copy.inventory;

        return copy.item;
    });
    const next = updatePlayer(match, player, (state) => ({ ...state, inventory }));

    return receive(next, player, { ...createChess(self, original.definition), equipment });
}

export function promoteChess(match: MatchState, player: PlayerIndex, chess: ChessId): MatchState {
    const next = promote(match, player, chess, "DIRECT");

    return next === match ? match : refill(next, player);
}

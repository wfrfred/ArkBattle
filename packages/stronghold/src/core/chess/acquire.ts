import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { activeCovenants, memberships, type Covenant } from "../covenant/index.js";
import type { EquipmentId } from "../equipment/equipment.js";
import { repeatGain } from "../garrison.js";
import { dispatch } from "../hook.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { Chess, ChessDefinition, ChessId } from "./chess.js";
import { createChess, insert } from "./inventory.js";
import { refill } from "./pending.js";
import { resolvePromotion } from "./promotion.js";

export interface OperatorGainedContext {
    readonly player: PlayerIndex;
    readonly chess: Chess;
    readonly ordinal: number;
    readonly covenants: readonly Covenant[];
}

export function gainCount(match: MatchState, player: PlayerIndex, chess: ChessId): number {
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

function resolveGainPromotion(
    match: MatchState,
    player: PlayerIndex,
    chess: ChessId,
    previous: ReadonlyMap<ChessId, Chess>,
): MatchState {
    const promoted = resolvePromotion(match, player, chess);
    if (promoted !== match) {
        return promoted;
    }
    const { inventory } = match.players[player]!;
    const current = inventory.chess.get(chess);
    if (!current?.definition.promotion || inventory.pending.includes(chess)) {
        return match;
    }
    // 内层发放时外层材料尚在获得中。只重试这次取得期间新增的待补位材料。
    for (const id of inventory.pending) {
        if (
            typeof id === "number" &&
            !previous.has(id) &&
            !inventory.acquiring.has(id) &&
            inventory.chess.get(id)?.definition.id === current.definition.id
        ) {
            return resolvePromotion(match, player, id);
        }
    }
    return match;
}

function receive(
    match: MatchState,
    player: PlayerIndex,
    item: Chess,
    nextEquipmentId: number,
): MatchState {
    const { inventory, strategy, roundStats } = match.players[player]!;
    const { acquiring } = inventory;
    const ordinal = roundStats.acquired + 1;
    match = updatePlayer(match, player, (state) => {
        const next = insert(state, item);
        return {
            ...next,
            inventory: {
                ...next.inventory,
                nextEquipmentId,
                acquiring: new Set(acquiring).add(item.id),
            },
            roundStats: {
                ...roundStats,
                acquired: ordinal,
                chessGained: roundStats.chessGained + 1,
            },
        };
    });
    const context = {
        player,
        chess: item,
        ordinal,
        covenants: memberships(match, player, item.id),
    };
    match = repeatGain(match, player, item.id, gainCount(match, player, item.id));
    match = updatePlayer(match, player, (self) => ({
        ...self,
        inventory: { ...self.inventory, acquiring },
    }));
    match = refill(resolveGainPromotion(match, player, item.id, inventory.chess), player);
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
    return receive(match, player, createChess(self, definition), self.inventory.nextEquipmentId);
}

export function copyChess(match: MatchState, player: PlayerIndex, chess: ChessId): MatchState {
    const self = match.players[player];
    const original = self?.inventory.chess.get(chess);
    if (
        !self ||
        !original ||
        self.eliminatedRound !== null ||
        self.inventory.pending.includes(chess)
    ) {
        return match;
    }
    let nextEquipmentId = self.inventory.nextEquipmentId;
    const equipment = original.equipment.map(
        (item) => item && { id: nextEquipmentId++ as EquipmentId, definition: item.definition },
    );
    return receive(
        match,
        player,
        { ...createChess(self, original.definition), equipment },
        nextEquipmentId,
    );
}

export function promoteChess(match: MatchState, player: PlayerIndex, chess: ChessId): MatchState {
    const promoted = resolvePromotion(match, player, chess, true);
    return promoted === match ? match : refill(promoted, player);
}

import { resolve } from "arkbattle/core/common/contribution.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Ref } from "../ref.js";
import { findPlacedChess, type ChessLocation } from "../board/query.js";
import { memberships, type Covenant } from "../covenant/index.js";
import { targetEffects, type ChessEffect } from "../effects.js";
import { garrisonsOf, type GarrisonBinding } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Chess, ChessId } from "./chess.js";

export interface ChessDetails {
    readonly chess: Chess;
    readonly location: Exclude<ChessLocation, { type: "OVERFLOW" }>;
    readonly covenants: readonly Covenant[];
    readonly garrisons: readonly GarrisonBinding[];
    readonly effects: readonly ChessEffect[];
}

export function getChessDetails(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
): ChessDetails | null {
    const self = player.get(match);
    const located = self && findPlacedChess(self.board, id);
    if (!located) {
        return null;
    }

    return {
        ...located,
        covenants: memberships(match, player, id),
        garrisons: garrisonsOf(match, player, id),
        effects: targetEffects(self, id),
    };
}

export function gainCount(match: MatchState, player: Ref<PlayerState>, chess: Chess): number {
    let count = 1;

    for (const gain of resolve(player.get(match)!.chess.gainCount)) {
        const value = gain(match, { player, chess });
        assertNonnegativeSafeInteger(value, "gain count");
        count = Math.max(count, value);
    }

    return count;
}

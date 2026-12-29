import { resolve } from "arkbattle/core/common/contribution.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Ref } from "../common/ref.js";
import { memberships, type Covenant } from "../covenant/index.js";
import { targetEffects, type ChessEffect } from "../effects.js";
import type { Placement } from "../formation/formation.js";
import { garrisonsOf, type GarrisonBinding } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Chess, ChessId } from "./chess.js";

export type ChessLocation =
    | { readonly type: "BOARD"; readonly placement: Placement }
    | { readonly type: "BENCH"; readonly slot: number };

export interface ChessDetails {
    readonly chess: Chess;
    readonly location: ChessLocation;
    readonly covenants: readonly Covenant[];
    readonly garrisons: readonly GarrisonBinding[];
    readonly effects: readonly ChessEffect[];
}

export function locateChess(
    state: PlayerState,
    id: ChessId,
): Pick<ChessDetails, "chess" | "location"> | null {
    const chess = state.inventory.chess.get(id);
    if (!chess) {
        return null;
    }

    const { placements, bench } = state.formation;
    const placement = placements.find(
        ({ entry }) => entry.type === "OPERATOR" && entry.chess === id,
    );
    if (placement) {
        return { chess, location: { type: "BOARD", placement } };
    }

    const slot = bench.findIndex((entry) => entry?.type === "OPERATOR" && entry.chess === id);

    return slot < 0 ? null : { chess, location: { type: "BENCH", slot } };
}

export function getChessDetails(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
): ChessDetails | null {
    const self = player.get(match);
    const located = self && locateChess(self, id);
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

    for (const gain of resolve(player.get(match)!.inventory.gainCount)) {
        const value = gain(match, { player, chess });
        assertNonnegativeSafeInteger(value, "gain count");
        count = Math.max(count, value);
    }

    return count;
}

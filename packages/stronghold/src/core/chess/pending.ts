import { restoreEquipment } from "../equipment/merge.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { removeFromInventory } from "./inventory.js";
import { reconcileFormation } from "../formation/summons.js";
import { planPromotion, resolvePromotion } from "./promotion.js";
import type { ChessId } from "./chess.js";

function fillBench(
    match: MatchState,
    player: PlayerIndex,
    item: ChessId,
    slot: number,
): MatchState {
    const { inventory, formation } = match.players[player]!;
    const bench = formation.bench.slice();
    bench[slot] = { type: "OPERATOR", chess: item };
    return updatePlayer(match, player, (state) => ({
        ...state,
        formation: { ...formation, bench },
        inventory: {
            ...inventory,
            pending: inventory.pending.filter((entry) => entry !== item),
        },
    }));
}

export function previewBench(match: MatchState, player: PlayerIndex) {
    for (;;) {
        const { inventory, formation } = match.players[player]!;
        const slot = formation.bench.lastIndexOf(null);
        const item = inventory.pending.find(
            (entry) => typeof entry === "number" && !inventory.acquiring.has(entry),
        );
        if (slot < 0 || typeof item !== "number") {
            return formation;
        }
        match = fillBench(match, player, item, slot);
        const promotion = planPromotion(match, player, item);
        if (promotion) {
            match = reconcileFormation(promotion.next, player);
        }
    }
}

export function refill(match: MatchState, player: PlayerIndex): MatchState {
    for (;;) {
        const { inventory, formation } = match.players[player]!;
        const slot = formation.bench.lastIndexOf(null);
        const item = inventory.pending.find((entry) =>
            typeof entry === "number"
                ? slot >= 0 && !inventory.acquiring.has(entry)
                : inventory.equipment.includes(null),
        );
        if (item === undefined) {
            return match;
        }
        if (typeof item !== "number") {
            match = restoreEquipment(match, player, item);
            continue;
        }
        match = fillBench(match, player, item, slot);
        match = resolvePromotion(match, player, item);
    }
}

export function discardOverflow(match: MatchState, player: PlayerIndex): MatchState {
    const { pending } = match.players[player]!.inventory;
    if (!pending.length) {
        return match;
    }
    const ids = new Set(pending.filter((entry): entry is ChessId => typeof entry === "number"));
    return updatePlayer(match, player, (state) => {
        const next = removeFromInventory(state, ids);
        return { ...next, inventory: { ...next.inventory, pending: [] } };
    });
}

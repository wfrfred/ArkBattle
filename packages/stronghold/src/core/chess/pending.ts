import { releaseHoldings } from "../pool/index.js";
import { setSlot } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { removeFromInventory } from "./inventory.js";
import { preparePromotion, settlePromotion } from "./promotion.js";

export function refill(match: MatchState, player: PlayerIndex): MatchState {
    while (match.players[player]!.eliminatedRound === null) {
        const { inventory, formation } = match.players[player]!;
        const slot = formation.bench.lastIndexOf(null);
        const hand = inventory.equipment.indexOf(null);
        const item = inventory.pending.find((entry) =>
            entry.type === "OPERATOR"
                ? slot >= 0 && !inventory.acquiring.has(entry.chess)
                : hand >= 0,
        );
        if (!item) {
            return match;
        }

        const remaining = {
            ...inventory,
            pending: inventory.pending.filter((entry) => entry !== item),
        };
        if (item.type === "EQUIPMENT") {
            match = updatePlayer(match, player, (state) => ({
                ...state,
                inventory: setSlot(remaining, null, hand, item.item),
            }));
            match = mergeEquipment(match, player, item.item.id);
            continue;
        }

        const bench = formation.bench.slice();
        bench[slot] = item;
        match = updatePlayer(match, player, (state) => ({
            ...state,
            formation: { ...formation, bench },
            inventory: remaining,
        }));
        const promotion = preparePromotion(match, player, item.chess, "REFILL");
        if (promotion) {
            match = settlePromotion(promotion);
        }
    }

    return match;
}

export function discardOverflow(match: MatchState, player: PlayerIndex): MatchState {
    const { pending, chess } = match.players[player]!.inventory;
    if (!pending.length) {
        return match;
    }

    const ids = new Set(
        pending.flatMap((entry) => (entry.type === "OPERATOR" ? [entry.chess] : [])),
    );

    match = releaseHoldings(
        match,
        player,
        Array.from(ids, (id) => chess.get(id)!),
        pending.flatMap((entry) => (entry.type === "EQUIPMENT" ? [entry.item] : [])),
    );

    return updatePlayer(match, player, (state) => {
        const next = removeFromInventory(state, ids, null);

        return { ...next, inventory: { ...next.inventory, pending: [] } };
    });
}

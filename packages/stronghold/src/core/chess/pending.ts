import { setSlot } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { updatePlayer, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { removeFromInventory } from "./inventory.js";
import { promote } from "./promotion.js";

export function refill(match: MatchState, player: PlayerIndex): MatchState {
    for (;;) {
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
        match = promote(match, player, item.chess, "REFILL");
    }
}

export function discardOverflow(match: MatchState, player: PlayerIndex): MatchState {
    const { pending } = match.players[player]!.inventory;
    if (!pending.length) {
        return match;
    }

    const ids = new Set(
        pending.flatMap((entry) => (entry.type === "OPERATOR" ? [entry.chess] : [])),
    );

    return updatePlayer(match, player, (state) => {
        const next = removeFromInventory(state, ids, null);

        return { ...next, inventory: { ...next.inventory, pending: [] } };
    });
}

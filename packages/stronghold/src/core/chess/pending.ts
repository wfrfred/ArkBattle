import { replaceIn } from "arkbattle/core/common/object.js";
import type { Equipment } from "../equipment/equipment.js";
import { setSlot, wornEquipment } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { releaseEquipment, releaseOperators } from "../pool/operations.js";
import type { Chess, ChessId } from "./chess.js";
import { removeFromInventory } from "./inventory.js";
import { preparePromotion, settlePromotion } from "./promotion.js";

export function refill(match: MatchState, player: PlayerIndex): MatchState {
    while (match.players[player]!.eliminatedRound === null) {
        const self = match.players[player]!;
        const { inventory, formation } = self;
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
            match = replaceIn(
                match,
                ["players", player, "inventory"],
                setSlot(remaining, null, hand, item.item),
            );
            match = mergeEquipment(match, player, item.item.id);
            continue;
        }

        const bench = formation.bench.slice();
        bench[slot] = item;
        match = replaceIn(match, ["players", player], {
            ...self,
            formation: { ...formation, bench },
            inventory: remaining,
        });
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

    const ids = new Set<ChessId>();
    const operators: Chess[] = [];
    const equipment: Equipment[] = [];

    for (const entry of pending) {
        if (entry.type === "OPERATOR") {
            ids.add(entry.chess);
            operators.push(chess.get(entry.chess)!);
        } else {
            equipment.push(entry.item);
        }
    }

    equipment.push(...wornEquipment(operators));
    match = releaseOperators(match, player, operators);
    match = releaseEquipment(match, equipment);

    const next = removeFromInventory(match.players[player]!, ids, null);

    return replaceIn(match, ["players", player], {
        ...next,
        inventory: { ...next.inventory, pending: [] },
    });
}

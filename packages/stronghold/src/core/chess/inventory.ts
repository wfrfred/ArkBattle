import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { releaseTargets } from "../effects.js";
import { store } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { assertPlacementRules } from "../formation/board.js";
import type { FormationEntry, Placement } from "../formation/formation.js";
import { replacePlayer, type MatchState } from "../match.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import type { Chess, ChessDefinition, ChessForm, ChessId } from "./chess.js";

export function createChess(
    state: PlayerState,
    definition: ChessDefinition,
    form: ChessForm,
): Chess {
    assertNonnegativeSafeInteger(form.equipmentSlots, "equipment slots");
    assertNonnegativeSafeInteger(form.sellPrice, "sell price");
    assertPlacementRules(form.placement, form.summons);

    return {
        id: state.inventory.nextChessId as ChessId,
        definition,
        form,
        equipment: new Array<null>(form.equipmentSlots).fill(null),
        sellPrice: form.sellPrice,
        progress: new Map(),
    };
}

export function insert(state: PlayerState, item: Chess, placement: Placement | null): PlayerState {
    const { inventory, formation } = state;
    const entry: FormationEntry = { type: "OPERATOR", chess: item.id };
    const slot = formation.bench.lastIndexOf(null);
    let next = formation;
    let pending = inventory.pending;
    if (placement) {
        const id = formation.nextPlacementId as Placement["id"];
        next = {
            ...formation,
            nextPlacementId: id + 1,
            placements: [...formation.placements, { ...placement, id, entry }],
        };
    } else if (slot >= 0) {
        const bench = formation.bench.slice();
        bench[slot] = entry;
        next = { ...formation, bench };
    } else {
        pending = [...pending, entry];
    }

    return {
        ...state,
        formation: next,
        inventory: {
            ...inventory,
            pending,
            chess: new Map(inventory.chess).set(item.id, item),
            nextChessId: item.id + 1,
        },
    };
}

export function beginAcquisition(state: PlayerState, id: ChessId): PlayerState {
    const { inventory } = state;

    return {
        ...state,
        inventory: { ...inventory, acquiring: new Set(inventory.acquiring).add(id) },
    };
}

export function endAcquisition(state: PlayerState, id: ChessId): PlayerState {
    const { inventory } = state;
    const acquiring = new Set(inventory.acquiring);
    acquiring.delete(id);

    return { ...state, inventory: { ...inventory, acquiring } };
}

export function removeFromInventory(
    state: PlayerState,
    ids: ReadonlySet<ChessId>,
    product: ChessId | null,
): PlayerState {
    const { formation, inventory } = state;
    const chess = new Map(inventory.chess);
    const acquiring = new Set(inventory.acquiring);

    for (const id of ids) {
        chess.delete(id);
        acquiring.delete(id);
    }
    function removed(entry: FormationEntry): boolean {
        return ids.has(entry.type === "OPERATOR" ? entry.chess : entry.owner);
    }

    return {
        ...state,
        inventory: {
            ...inventory,
            chess,
            acquiring,
            pending: inventory.pending.filter(
                (item) => item.type !== "OPERATOR" || !ids.has(item.chess),
            ),
        },
        formation: {
            ...formation,
            bench: formation.bench.map((entry) => (entry && removed(entry) ? null : entry)),
            placements: formation.placements.filter(({ entry }) => !removed(entry)),
        },
        effects: releaseTargets(state.effects, ids, product),
        choices: state.choices.filter(
            (choice) => choice.type !== "REPLACEMENT" || !ids.has(choice.chess),
        ),
    };
}

export function removeCarriers(
    state: PlayerState,
    ids: ReadonlySet<ChessId>,
    product: ChessId | null,
): PlayerState {
    const next = removeFromInventory(state, ids, product);
    let { inventory } = next;

    for (const id of ids) {
        for (const item of state.inventory.chess.get(id)!.equipment) {
            if (item) {
                inventory = store(inventory, item);
            }
        }
    }

    return { ...next, inventory };
}

export function mergeReturnedEquipment(
    match: MatchState,
    player: PlayerIndex,
    materials: readonly Chess[],
): MatchState {
    for (const carrier of materials) {
        for (const item of carrier.equipment) {
            if (item) {
                match = mergeEquipment(match, player, item.id);
            }
        }
    }

    return match;
}

export function setSellPrice(
    match: MatchState,
    player: PlayerIndex,
    id: ChessId,
    price: number,
): MatchState {
    assertNonnegativeSafeInteger(price, "sell price");
    const self = match.players[player];
    const item = self?.inventory.chess.get(id);
    if (!self || !item || item.sellPrice === price) {
        return match;
    }

    return replacePlayer(match, player, {
        ...self,
        inventory: {
            ...self.inventory,
            chess: new Map(self.inventory.chess).set(id, { ...item, sellPrice: price }),
        },
    });
}

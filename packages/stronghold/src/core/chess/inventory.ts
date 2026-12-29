import type { Ref } from "../ref.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import { enableTarget, releaseTargets } from "../effects.js";
import { disableEquipment, enableEquipment, store, wornEquipment } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { assertPlacementRules } from "../formation/board.js";
import type { FormationEntry, Placement } from "../formation/formation.js";
import { enableGarrisons, disableGarrisons } from "../garrison.js";
import { isPendingChess } from "../inventory.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Chess, ChessId, Input } from "./chess.js";

export function createChess(state: PlayerState, { definition, form }: Input): Chess {
    if (form !== definition.normal && form !== definition.golden) {
        throw new RangeError("operator form does not belong to its definition");
    }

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

export function enterInventory(next: PlayerState, chess: ChessId): PlayerState {
    next = enableTarget(next, chess);
    next = enableGarrisons(next, chess);

    for (const item of next.inventory.chess.get(chess)!.equipment) {
        if (item) {
            next = enableEquipment(next, item, chess);
        }
    }

    return next;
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

    const inserted: PlayerState = {
        ...state,
        formation: next,
        inventory: {
            ...inventory,
            pending,
            chess: new Map(inventory.chess).set(item.id, item),
            nextChessId: item.id + 1,
        },
    };

    return pending === inventory.pending ? enterInventory(inserted, item.id) : inserted;
}

export function beginAcquisition(state: PlayerState, id: ChessId): PlayerState {
    const acquiring = new Set(state.inventory.acquiring).add(id);

    return replaceIn(state, ["inventory", "acquiring"], acquiring);
}

export function endAcquisition(state: PlayerState, id: ChessId): PlayerState {
    const acquiring = new Set(state.inventory.acquiring);

    return acquiring.delete(id) ? replaceIn(state, ["inventory", "acquiring"], acquiring) : state;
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

    let detached = state;

    for (const id of ids) {
        if (!isPendingChess(inventory, id)) {
            detached = disableGarrisons(detached, id);

            for (const item of inventory.chess.get(id)!.equipment) {
                if (item) {
                    detached = disableEquipment(detached, item, id);
                }
            }
        }
    }

    detached = releaseTargets(detached, ids, product);

    return {
        ...detached,
        inventory: {
            ...detached.inventory,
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
    let next = removeFromInventory(state, ids, product);

    for (const id of ids) {
        for (const item of state.inventory.chess.get(id)!.equipment) {
            if (item) {
                next = store(next, item);
            }
        }
    }

    return next;
}

export function mergeReturnedEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    materials: readonly Chess[],
): MatchState {
    for (const item of wornEquipment(materials)) {
        match = mergeEquipment(match, player, item.id);
    }

    return match;
}

export function setSellPrice(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
    price: number,
): MatchState {
    assertNonnegativeSafeInteger(price, "sell price");
    const self = player.get(match);
    const item = self?.inventory.chess.get(id);
    if (!self || !item || item.sellPrice === price) {
        return match;
    }

    return replaceIn(
        match,
        ["players", player.index, "inventory", "chess"],
        new Map(self.inventory.chess).set(id, { ...item, sellPrice: price }),
    );
}

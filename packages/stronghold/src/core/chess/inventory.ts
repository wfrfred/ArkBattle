import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Initial as Destination } from "arkbattle/core/unit/capability/occupancy/index.js";
import { addChess, placeChess, placeOnField, removeChess } from "../board/operations.js";
import { assertPlacementRules } from "../board/placement.js";
import { findChess, findPlacedChess, locateChess } from "../board/query.js";
import { enableTarget, releaseTargets } from "../effects.js";
import type { Equipment } from "../equipment/equipment.js";
import { disableEquipment, enableEquipment, returnEquipment } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { enableGarrisons, disableGarrisons } from "../garrison.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { createRef, type Ref } from "../ref.js";
import type { Chess, ChessId, Input } from "./chess.js";

function getChess(this: object, match: MatchState): Chess | undefined {
    const reference = this as Ref<Chess>;

    return reference.player.get(match)?.board.chess.get(reference);
}

export function createChess(self: PlayerState, { definition, form }: Input): Chess {
    if (form !== definition.normal && form !== definition.golden) {
        throw new RangeError("operator form does not belong to its definition");
    }

    assertNonnegativeSafeInteger(form.equipmentSlots, "equipment slots");
    assertNonnegativeSafeInteger(form.sellPrice, "sell price");
    assertPlacementRules(form.placement, form.summons);

    const id = self.board.nextChessId as ChessId;

    return {
        ref: createRef<Chess>({ player: self.ref, id }, getChess),
        definition,
        form,
        equipment: new Array<null>(form.equipmentSlots).fill(null),
        sellPrice: form.sellPrice,
        progress: new Map(),
    };
}

function* wornEquipment(carrier: Chess): Iterable<Ref<Equipment>> {
    for (const item of carrier.equipment) {
        if (item) {
            yield item;
        }
    }
}

export function enableChess(self: PlayerState, id: ChessId): PlayerState {
    const placed = findPlacedChess(self.board, id);
    if (!placed) {
        return self;
    }

    self = enableTarget(self, id);
    self = enableGarrisons(self, id);

    for (const item of wornEquipment(placed.chess)) {
        self = enableEquipment(self, self.board.equipment.get(item)!, id);
    }

    return self;
}

export function insert(self: PlayerState, item: Chess, position: Destination | null): PlayerState {
    const registered = addChess(self.board, item);
    const board = position
        ? placeOnField(registered, { type: "OPERATOR", chess: item.ref }, position).board
        : placeChess(registered, item.ref);

    return enableChess({ ...self, board }, item.ref.id);
}

export function beginAcquisition(self: PlayerState, id: ChessId): PlayerState {
    const acquiring = new Set(self.chess.acquiring).add(id);

    return replaceIn(self, ["chess", "acquiring"], acquiring);
}

export function endAcquisition(self: PlayerState, id: ChessId): PlayerState {
    const acquiring = new Set(self.chess.acquiring);

    return acquiring.delete(id) ? replaceIn(self, ["chess", "acquiring"], acquiring) : self;
}

export function removeFromInventory(
    self: PlayerState,
    ids: ReadonlySet<ChessId>,
    product: ChessId | null,
): PlayerState {
    if (!ids.size) {
        return self;
    }

    const removed: Ref<Chess>[] = [];
    const acquiring = new Set(self.chess.acquiring);

    for (const id of ids) {
        const carrier = findChess(self.board, id)!;
        removed.push(carrier.ref);
        acquiring.delete(id);
        const location = locateChess(self.board, carrier.ref);
        if (!location || location.type === "OVERFLOW") {
            continue;
        }

        self = disableGarrisons(self, id);

        for (const item of wornEquipment(carrier)) {
            self = disableEquipment(self, self.board.equipment.get(item)!, id);
        }
    }

    self = releaseTargets(self, ids, product);
    let { board } = self;

    for (const reference of removed) {
        board = removeChess(board, reference);
    }

    return {
        ...self,
        board,
        chess: { ...self.chess, acquiring },
        choices: self.choices.filter(
            (choice) => choice.type !== "REPLACEMENT" || !ids.has(choice.chess),
        ),
    };
}

export function removeCarriers(
    self: PlayerState,
    materials: readonly Chess[],
    product: ChessId | null,
): PlayerState {
    const ids = new Set(materials.map((item) => item.ref.id));
    self = removeFromInventory(self, ids, product);

    for (const carrier of materials) {
        for (const item of wornEquipment(carrier)) {
            self = returnEquipment(self, item);
        }
    }

    return self;
}

export function mergeReturnedEquipment(
    match: MatchState,
    player: Ref<PlayerState>,
    materials: readonly Chess[],
): MatchState {
    for (const carrier of materials) {
        for (const item of wornEquipment(carrier)) {
            match = mergeEquipment(match, player, item.id);
        }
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
    const item = self && findChess(self.board, id);
    if (!self || !item || item.sellPrice === price) {
        return match;
    }

    return replaceIn(
        match,
        ["players", player.index, "board", "chess"],
        self.board.chess.replace(item.ref, { ...item, sellPrice: price }),
    );
}

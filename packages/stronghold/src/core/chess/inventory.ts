import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Initial as Destination } from "arkbattle/core/unit/capability/occupancy/index.js";
import { addChess, placeChess, placeOnField, removeChess } from "../board/operations.js";
import { findChess, findPlacedChess, locateChess } from "../board/query.js";
import { enableTarget, releaseTargets } from "../effects.js";
import type { Equipment } from "../equipment/equipment.js";
import { disableEquipment, enableEquipment, returnEquipment } from "../equipment/inventory.js";
import { mergeEquipment } from "../equipment/merge.js";
import { initialize as createGarrison } from "../garrison/garrison.js";
import { garrisonsOf } from "../garrison/query.js";
import { enableGarrison, disableGarrison } from "../garrison/operations.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { createRef, type Ref } from "../ref.js";
import type { Chess, ChessId, Input } from "./chess.js";

function getChess(this: object, match: MatchState): Chess | undefined {
    const reference = this as Ref<Chess>;

    return reference.player.get(match)?.board.chess.get(reference);
}

export function createChess(
    match: MatchState,
    player: Ref<PlayerState>,
    { definition, form }: Input,
): Chess {
    const self = player.get(match)!;
    const selected = definition.forms[form];
    const { resolved: operator } = self.operators.get(selected)!;
    const { equipmentSlots, sellPrice, garrisons } = selected;
    const id = self.board.nextChessId as ChessId;
    const ref = createRef<Chess>({ player, id }, getChess);

    return {
        ref,
        definition,
        form,
        operator,
        equipment: new Array<null>(equipmentSlots).fill(null),
        sellPrice,
        garrisons: garrisons.map((entry, slot) =>
            createGarrison(match, ref, { type: "INNATE", slot }, entry),
        ),
    };
}

function* wornEquipment(carrier: Chess): Iterable<Ref<Equipment>> {
    for (const item of carrier.equipment) {
        if (item) {
            yield item;
        }
    }
}

export function enableChess(match: MatchState, host: Ref<Chess>): MatchState {
    const { player, id } = host;
    const self = player.get(match)!;
    const placed = findPlacedChess(self.board, id);
    if (!placed) {
        return match;
    }

    let next = enableTarget(self, id);

    for (const item of wornEquipment(placed.chess)) {
        next = enableEquipment(next, next.board.equipment.get(item)!, id);
    }

    match = replaceIn(match, ["players", player.index], next);

    for (const instance of garrisonsOf(match, host)) {
        match = enableGarrison(match, instance.ref);
    }

    return match;
}

export function insert(match: MatchState, item: Chess, position: Destination | null): MatchState {
    const { player } = item.ref;
    const registered = addChess(player.get(match)!.board, item);
    const board = position
        ? placeOnField(registered, { type: "OPERATOR", chess: item.ref }, position).board
        : placeChess(registered, item.ref);

    return enableChess(replaceIn(match, ["players", player.index, "board"], board), item.ref);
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
    product: Ref<Chess> | null,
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
    match: MatchState,
    player: Ref<PlayerState>,
    materials: readonly Chess[],
    product: Ref<Chess> | null,
): MatchState {
    for (const carrier of materials) {
        for (const instance of garrisonsOf(match, carrier.ref)) {
            const current = instance.ref.get(match);
            if (current) {
                match = disableGarrison(match, current);
            }
        }
    }

    const ids = new Set(materials.map((item) => item.ref.id));
    let self = removeFromInventory(player.get(match)!, ids, product);

    for (const carrier of materials) {
        for (const item of wornEquipment(carrier)) {
            self = returnEquipment(self, item);
        }
    }

    return replaceIn(match, ["players", player.index], self);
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

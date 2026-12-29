import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { State as Board } from "../board/board.js";
import { placeEquipment, removeEquipment } from "../board/operations.js";
import {
    findEquipment,
    locateChess,
    locateEquipment,
    type EquipmentLocation,
} from "../board/query.js";
import type { ChessId } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { createRef, type Ref } from "../ref.js";
import type {
    Equipment,
    EquipmentContext,
    Input,
    EquipmentId,
    EquipmentSource,
} from "./equipment.js";

function getEquipment(this: object, match: MatchState): Equipment | undefined {
    const reference = this as Ref<Equipment>;

    return reference.player.get(match)?.board.equipment.get(reference);
}

export function createEquipment(
    self: PlayerState,
    { definition, form }: Input,
    source: EquipmentSource,
): Equipment {
    if (form !== definition.normal && form !== definition.golden) {
        throw new RangeError("equipment form does not belong to its definition");
    }

    const id = self.board.nextEquipmentId as EquipmentId;

    return {
        ref: createRef<Equipment>({ player: self.ref, id }, getEquipment),
        definition,
        form,
        poolExempt: source === "GRANT" || form === definition.golden,
        progress: 0,
    };
}

export function enableEquipment(
    self: PlayerState,
    item: Equipment,
    chess: ChessId | null,
): PlayerState {
    return item.form.onEnable?.(self, { player: self.ref, equipment: item.ref.id, chess }) ?? self;
}

export function disableEquipment(
    self: PlayerState,
    item: Equipment,
    chess: ChessId | null,
): PlayerState {
    return item.form.onDisable?.(self, { player: self.ref, equipment: item.ref.id, chess }) ?? self;
}

export type Slot = Exclude<EquipmentLocation, { type: "OVERFLOW" }>;

function carrierId(location: Slot): ChessId | null {
    return location.type === "EQUIPPED" ? location.chess.id : null;
}

export function findActiveEquipment(board: Board, id: EquipmentId) {
    const item = findEquipment(board, id);
    const location = item && locateEquipment(board, item.ref);
    if (!item || !location || location.type === "OVERFLOW") {
        return undefined;
    }
    if (location.type === "EQUIPPED" && locateChess(board, location.chess)?.type === "OVERFLOW") {
        return undefined;
    }

    return { item, location };
}

export function resolveEquipment(
    match: MatchState,
    { player, chess, equipment }: EquipmentContext,
) {
    const self = player.get(match);
    const source = self && findActiveEquipment(self.board, equipment);

    return source && carrierId(source.location) === chess ? source : undefined;
}

export function equipmentProgress(match: MatchState, context: EquipmentContext): number | null {
    return resolveEquipment(match, context)?.item.progress ?? null;
}

export function setEquipmentProgress(
    match: MatchState,
    context: EquipmentContext,
    progress: number,
): MatchState {
    assertFiniteNumber(progress, "equipment progress");
    const item = resolveEquipment(match, context)?.item;
    if (!item || item.progress === progress) {
        return match;
    }

    const { equipment } = context.player.get(match)!.board;

    return replaceIn(
        match,
        ["players", context.player.index, "board", "equipment"],
        equipment.replace(item.ref, { ...item, progress }),
    );
}

function setSlot(board: Board, location: Slot, item: Ref<Equipment> | null): Board {
    if (location.type === "BACKPACK") {
        return replaceIn(board, ["backpack", location.index], item);
    }

    const carrier = board.chess.get(location.chess)!;
    const updated = replaceIn(carrier, ["equipment", location.slot], item);

    return replaceIn(board, ["chess"], board.chess.replace(location.chess, updated));
}

export function replaceSlot(
    self: PlayerState,
    location: Slot,
    item: Equipment | null,
): PlayerState {
    const { board } = self;
    const previous =
        location.type === "BACKPACK"
            ? board.backpack[location.index]
            : board.chess.get(location.chess)!.equipment[location.slot];
    const chess = carrierId(location);
    const remaining = previous ? removeEquipment(board, previous) : board;
    const updated = setSlot(remaining, location, item?.ref ?? null);
    self = { ...self, board: updated };

    if (previous) {
        self = disableEquipment(self, board.equipment.get(previous)!, chess);
    }

    return item ? enableEquipment(self, item, chess) : self;
}

export function store(self: PlayerState, item: Equipment): PlayerState {
    const board = placeEquipment(self.board, item.ref);

    return board === self.board ? self : enableEquipment({ ...self, board }, item, null);
}

export function returnEquipment(self: PlayerState, ref: Ref<Equipment>): PlayerState {
    const { equipment, backpack } = self.board;
    const item = equipment.get(ref)!;
    if (backpack.includes(null)) {
        return store(self, item);
    }

    // 返装时才进入溢出，补位顺序在已等待的装备之后。保留原引用与进度。
    return replaceIn(self, ["board", "equipment"], equipment.remove(ref).add(ref, item));
}

export function invalidateReplacements(state: PlayerState, ...removed: EquipmentId[]): PlayerState {
    const choices = state.choices.filter(
        (choice) =>
            choice.type !== "REPLACEMENT" ||
            (!removed.includes(choice.equipment) && !removed.includes(choice.previous)),
    );

    return choices.length === state.choices.length ? state : { ...state, choices };
}

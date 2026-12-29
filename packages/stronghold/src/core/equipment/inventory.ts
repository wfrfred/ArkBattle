import { assertFiniteNumber } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Chess, ChessId } from "../chess/chess.js";
import { isPendingChess, type State as InventoryState } from "../inventory.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type {
    Equipment,
    EquipmentContext,
    Input,
    EquipmentId,
    EquipmentSource,
} from "./equipment.js";

export function createEquipment(
    inventory: InventoryState,
    { definition, form }: Input,
    source: EquipmentSource,
) {
    if (form !== definition.normal && form !== definition.golden) {
        throw new RangeError("equipment form does not belong to its definition");
    }

    const id = inventory.nextEquipmentId as EquipmentId;
    const item: Equipment = {
        id,
        definition,
        form,
        poolExempt: source === "GRANT" || form === definition.golden,
        progress: 0,
    };

    return { item, inventory: { ...inventory, nextEquipmentId: id + 1 } };
}

export interface EquipmentLocation {
    readonly chess: ChessId | null;
    readonly slot: number;
    readonly item: Equipment;
}

export function* wornEquipment(carriers: Iterable<Chess>): Iterable<Equipment> {
    for (const carrier of carriers) {
        for (const item of carrier.equipment) {
            if (item) {
                yield item;
            }
        }
    }
}

export function* allEquipment(inventory: InventoryState): Iterable<Equipment> {
    yield* wornEquipment(inventory.chess.values());

    for (const item of inventory.equipment) {
        if (item) {
            yield item;
        }
    }
    for (const entry of inventory.pending) {
        if (entry.type === "EQUIPMENT") {
            yield entry.item;
        }
    }
}

export function accessibleEquipment(inventory: InventoryState): EquipmentLocation[] {
    const result: EquipmentLocation[] = [];
    inventory.equipment.forEach((item, slot) => {
        if (item) {
            result.push({ chess: null, slot, item });
        }
    });

    for (const carrier of inventory.chess.values()) {
        if (isPendingChess(inventory, carrier.id)) {
            continue;
        }

        carrier.equipment.forEach((item, slot) => {
            if (item) {
                result.push({ chess: carrier.id, slot, item });
            }
        });
    }

    return result;
}

export function enableEquipment(
    self: PlayerState,
    item: Equipment,
    chess: ChessId | null,
): PlayerState {
    return item.form.onEnable?.(self, { player: self.ref, equipment: item.id, chess }) ?? self;
}

export function disableEquipment(
    self: PlayerState,
    item: Equipment,
    chess: ChessId | null,
): PlayerState {
    return item.form.onDisable?.(self, { player: self.ref, equipment: item.id, chess }) ?? self;
}

export function locateEquipment(
    match: MatchState,
    { player, chess, equipment }: EquipmentContext,
): EquipmentLocation | undefined {
    const inventory = player.get(match)?.inventory;
    if (!inventory || (chess !== null && isPendingChess(inventory, chess))) {
        return undefined;
    }

    const slots = chess === null ? inventory.equipment : inventory.chess.get(chess)?.equipment;
    const slot = slots?.findIndex((item) => item?.id === equipment) ?? -1;
    const item = slots?.[slot];

    return item ? { chess, slot, item } : undefined;
}

export function equipmentProgress(match: MatchState, context: EquipmentContext): number | null {
    return locateEquipment(match, context)?.item.progress ?? null;
}

export function setEquipmentProgress(
    match: MatchState,
    context: EquipmentContext,
    progress: number,
): MatchState {
    assertFiniteNumber(progress, "equipment progress");
    const source = locateEquipment(match, context);
    if (!source || source.item.progress === progress) {
        return match;
    }

    const self = context.player.get(match)!;

    const next = setSlot(self, source.chess, source.slot, { ...source.item, progress });

    return replaceIn(match, ["players", context.player.index], next);
}

export function setSlot(
    self: PlayerState,
    chess: ChessId | null,
    slot: number,
    item: Equipment | null,
): PlayerState {
    const carrier = chess === null ? null : self.inventory.chess.get(chess)!;
    const equipment = (carrier ?? self.inventory).equipment.slice();
    const previous = equipment[slot];
    equipment[slot] = item;

    if (carrier) {
        const updated = new Map(self.inventory.chess).set(carrier.id, { ...carrier, equipment });
        self = replaceIn(self, ["inventory", "chess"], updated);
    } else {
        self = replaceIn(self, ["inventory", "equipment"], equipment);
    }

    if (previous?.id === item?.id) {
        return self;
    }
    if (previous) {
        self = disableEquipment(self, previous, chess);
    }

    return item ? enableEquipment(self, item, chess) : self;
}

export function store(self: PlayerState, item: Equipment): PlayerState {
    const { inventory } = self;
    const slot = inventory.equipment.indexOf(null);
    if (slot < 0) {
        return replaceIn(
            self,
            ["inventory", "pending"],
            [...inventory.pending, { type: "EQUIPMENT", item }],
        );
    }

    return setSlot(self, null, slot, item);
}

export function invalidateReplacements(state: PlayerState, ...removed: EquipmentId[]): PlayerState {
    const choices = state.choices.filter(
        (choice) =>
            choice.type !== "REPLACEMENT" ||
            (!removed.includes(choice.equipment) && !removed.includes(choice.previous)),
    );

    return choices.length === state.choices.length ? state : { ...state, choices };
}

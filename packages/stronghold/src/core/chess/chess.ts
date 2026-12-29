import * as entries from "arkbattle/core/common/collection/entries.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Ref } from "../common/ref.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import type { Exchange } from "./sale.js";
import type { Covenant } from "../covenant/index.js";
import type { Equipment, Input as EquipmentInput } from "../equipment/index.js";
import type { PlacementDefinition, SummonDefinition } from "../formation/index.js";
import type { GarrisonDefinition } from "../garrison.js";
import type * as shop from "../shop/index.js";

export type ChessId = number & { readonly chess: unique symbol };

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChessForm {
    readonly id: string;
    readonly sellPrice: number;
    readonly equipmentSlots: number;
    readonly garrisons: readonly GarrisonDefinition[];
    readonly placement: PlacementDefinition;
    readonly summons: readonly SummonDefinition[];
}

export interface GoldenChessForm extends ChessForm {
    readonly requiredCopies: number;
}

export interface ChessDefinition {
    readonly type: "OPERATOR";
    readonly operatorId: string;
    readonly tier: Tier;
    readonly covenants: readonly Covenant[];
    readonly normal: ChessForm;
    readonly golden: GoldenChessForm | null;
    readonly purchasePrice?: shop.PurchasePrice;
}

export interface Input {
    readonly definition: ChessDefinition;
    readonly form: ChessForm;
}

export function isOperator(input: Input | EquipmentInput): input is Input {
    return input.definition.type === "OPERATOR";
}

export interface Chess extends Input {
    readonly id: ChessId;
    readonly equipment: readonly (Equipment | null)[];
    readonly sellPrice: number;
    readonly progress: ReadonlyMap<number, number>;
}

export type PendingItem =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "EQUIPMENT"; readonly item: Equipment };

export interface GainCountContext {
    readonly player: Ref<PlayerState>;
    readonly chess: Chess;
}

export type GainCount = (match: MatchState, context: GainCountContext) => number;

export interface InventoryState {
    readonly gainCount: readonly Contribution<GainCount>[];
    readonly exchange: readonly Contribution<Exchange>[];
    readonly chess: ReadonlyMap<ChessId, Chess>;
    readonly equipment: readonly (Equipment | null)[];
    readonly acquiring: ReadonlySet<ChessId>;
    readonly pending: readonly PendingItem[];
    readonly nextChessId: number;
    readonly nextEquipmentId: number;
}

export function isPendingChess(inventory: InventoryState, id: ChessId): boolean {
    return inventory.pending.some((entry) => entry.type === "OPERATOR" && entry.chess === id);
}

export function setGainCountContribution(
    self: PlayerState,
    entry: Contribution<GainCount>,
): PlayerState {
    return replaceIn(
        self,
        ["inventory", "gainCount"],
        entries.set(self.inventory.gainCount, entry),
    );
}

export function removeGainCountContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(
        self,
        ["inventory", "gainCount"],
        entries.remove(self.inventory.gainCount, id),
    );
}

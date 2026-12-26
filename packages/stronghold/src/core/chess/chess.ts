import type { OperatorConfiguration } from "arkbattle/content/operators/resolver.js";
import type { Covenant } from "../covenant/index.js";
import type { Equipment } from "../equipment/index.js";
import type { PlacementDefinition, SummonDefinition } from "../formation/index.js";
import type { GarrisonDefinition } from "../garrison.js";
import type { Contribution } from "../hook.js";
import type { PurchaseAdjustment, PurchaseContext } from "../shop/index.js";

export type ChessId = number & { readonly chess: unique symbol };

export type ChessDefinitionId = string;

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChessDefinition {
    readonly id: ChessDefinitionId;
    readonly normalId: ChessDefinitionId;
    readonly tier: Tier;
    readonly isGolden: boolean;
    readonly operatorId: string;
    readonly configuration: OperatorConfiguration;
    readonly sellPrice: number;
    readonly equipmentSlots: number;
    readonly covenants: readonly Covenant[];
    readonly promotion: {
        readonly count: number;
        readonly target: ChessDefinition;
    } | null;
    readonly garrisons: readonly GarrisonDefinition[];
    readonly contributions?: {
        readonly purchase?: readonly Contribution<PurchaseContext, PurchaseAdjustment | null>[];
    };
    readonly placement: PlacementDefinition;
    readonly summons: readonly SummonDefinition[];
}

export type PlayerRoster = readonly ChessDefinition[];

export interface Chess {
    readonly id: ChessId;
    readonly definition: ChessDefinition;
    readonly equipment: readonly (Equipment | null)[];
    readonly sellPrice: number;
    readonly progress: ReadonlyMap<number, number>;
}

export type PendingItem =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "EQUIPMENT"; readonly item: Equipment };

export interface InventoryState {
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

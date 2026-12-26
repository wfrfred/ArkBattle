import type { OperatorConfiguration } from "arkbattle/content/operators/resolver.js";
import type { Covenant } from "./covenant.js";

export type ChessId = number & { readonly chess: unique symbol };
export type EquipmentId = number & { readonly equipment: unique symbol };
export type ChessDefinitionId = string;

export interface ChessDefinition {
    readonly id: ChessDefinitionId;
    readonly normalId: ChessDefinitionId;
    readonly tier: 1 | 2 | 3 | 4 | 5 | 6;
    readonly isGolden: boolean;
    readonly operatorId: string;
    readonly configuration: OperatorConfiguration;
    readonly equipmentSlots: number;
    readonly covenants: readonly Covenant[];
    readonly promotion: {
        readonly count: number;
        readonly target: ChessDefinition;
    } | null;
}

export type PlayerRoster = ReadonlyMap<ChessDefinitionId, ChessDefinition>;

export interface EquipmentDefinition {
    readonly id: string;
}

export interface Equipment {
    readonly id: EquipmentId;
    readonly definition: EquipmentDefinition;
}

export interface Chess {
    readonly id: ChessId;
    readonly definition: ChessDefinition;
    readonly equipment: readonly (Equipment | null)[];
    readonly sellPrice: number;
}

export interface InventoryState {
    readonly chess: ReadonlyMap<ChessId, Chess>;
    readonly equipment: readonly (Equipment | null)[];
    readonly pending: readonly (ChessId | Equipment)[];
    readonly nextChessId: number;
    readonly nextEquipmentId: number;
}

import type { ChessId } from "../chess/chess.js";
import type { ChoiceId } from "../decision.js";
import type { Covenant } from "../covenant/index.js";
import type { Hook } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";

export type EquipmentId = number & { readonly equipment: unique symbol };

export interface EquipmentDefinition {
    readonly id: string;
    readonly upgrade: EquipmentDefinition | null;
    readonly tier?: number;
    readonly covenant?: Covenant;
    readonly consumeOnEquip?: boolean;
    readonly requiresSlot?: boolean;
    readonly canEquip?: (match: MatchState, context: EquipContext) => boolean;
    readonly onEquip?: (match: MatchState, context: EquipContext) => MatchState;
    readonly hooks?: {
        readonly preparationStarted?: readonly Hook<EquipmentContext>[];
        readonly preparationFinished?: readonly Hook<EquipmentContext>[];
    };
}

export interface Equipment {
    readonly id: EquipmentId;
    readonly definition: EquipmentDefinition;
    readonly progress?: number;
}

export interface EquipmentContext {
    readonly player: PlayerIndex;
    readonly equipment: EquipmentId;
    readonly chess: ChessId | null;
}

export interface EquipContext extends EquipmentContext {
    readonly chess: ChessId;
    readonly slot: number;
    readonly item: Equipment;
}

export interface EquipmentReplacement {
    readonly type: "REPLACEMENT";
    readonly id: ChoiceId;
    readonly equipment: EquipmentId;
    readonly chess: ChessId;
    readonly slot: number;
    readonly previous: EquipmentId;
}

export interface Recipe {
    readonly materials: readonly [string, string];
    readonly product: EquipmentDefinition;
    readonly upgrade?: boolean;
}

export interface EquipmentMergedContext {
    readonly player: PlayerIndex;
    readonly kind: "SAME" | "FUSION";
    readonly recipe: Recipe;
    readonly materials: readonly [Equipment, Equipment];
    readonly product: Equipment;
    readonly upgraded: boolean;
    readonly ordinal: number;
    readonly upgradeOrdinal: number | null;
}

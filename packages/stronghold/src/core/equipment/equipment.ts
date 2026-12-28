import type { Ref } from "../common/ref.js";
import type { Chess, ChessId } from "../chess/chess.js";
import type { ChoiceId } from "../decision/decision.js";
import type { Covenant } from "../covenant/index.js";
import type { Hook } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";

export type EquipmentDefinitionId = string;

export type EquipmentSource = "POOL" | "GRANT";

export type EquipmentId = number & { readonly equipment: unique symbol };

export interface EquipmentDefinition {
    readonly type: "EQUIPMENT";
    readonly id: EquipmentDefinitionId;
    readonly upgrade: EquipmentDefinition | null;
    readonly tier: number;
    readonly memberships?: (item: Equipment, carrier: Chess) => readonly Covenant[];
    readonly usage: "WEAR" | "CONSUME" | "CONSUME_SLOT";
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
    readonly poolExempt: boolean;
    readonly progress: number;
}

export interface EquipmentContext {
    readonly player: Ref<PlayerState>;
    readonly equipment: EquipmentId;
    readonly chess: ChessId | null;
}

export interface EquipContext {
    readonly player: Ref<PlayerState>;
    readonly chess: ChessId;
    readonly slot: number | null;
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
    readonly materials: readonly [EquipmentDefinitionId, EquipmentDefinitionId];
    readonly product: EquipmentDefinition;
    readonly upgrade: boolean;
}

export interface EquipmentMergedContext {
    readonly player: Ref<PlayerState>;
    readonly materials: readonly [Equipment, Equipment];
    readonly product: Equipment;
    readonly ordinal: number;
    readonly upgradeOrdinal: number | null;
}

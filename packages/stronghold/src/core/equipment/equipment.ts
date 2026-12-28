import type { Ref } from "../common/ref.js";
import type { Chess, ChessId } from "../chess/chess.js";
import type { ChoiceId } from "../decision/decision.js";
import type { Covenant } from "../covenant/index.js";
import type * as shop from "../shop/index.js";
import type { Hook } from "../hook.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";

export type EquipmentDefinitionId = string;

export type EquipmentSource = "POOL" | "GRANT";

export type EquipmentId = number & { readonly equipment: unique symbol };

export interface EquipmentDefinition {
    readonly type: "EQUIPMENT";
    readonly tier: number;
    readonly normal: EquipmentForm;
    readonly golden: EquipmentForm | null;
}

export interface EquipmentForm {
    readonly id: EquipmentDefinitionId;
    readonly memberships?: (item: Equipment, carrier: Chess) => readonly Covenant[];
    readonly usage: "WEAR" | "CONSUME" | "CONSUME_SLOT";
    readonly canEquip?: (match: MatchState, context: EquipContext) => boolean;
    readonly onEquip?: (match: MatchState, context: EquipContext) => MatchState;
    readonly contributions?: shop.Contributions<EquipmentContext>;
    readonly hooks?: shop.Hooks<EquipmentContext> & {
        readonly preparationStarted?: readonly Hook<EquipmentContext>[];
        readonly preparationFinished?: readonly Hook<EquipmentContext>[];
    };
}

export interface Input {
    readonly definition: EquipmentDefinition;
    readonly form: EquipmentForm;
}

export function upgradeInput({ definition, form }: Input): Input | null {
    return form === definition.normal && definition.golden
        ? { definition, form: definition.golden }
        : null;
}

export interface Equipment extends Input {
    readonly id: EquipmentId;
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
    readonly product: Input;
    readonly upgrade: boolean;
}

export interface EquipmentMergedContext {
    readonly player: Ref<PlayerState>;
    readonly materials: readonly [Equipment, Equipment];
    readonly product: Equipment;
    readonly ordinal: number;
    readonly upgradeOrdinal: number | null;
}

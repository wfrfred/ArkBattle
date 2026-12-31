import * as entries from "arkbattle/core/common/collection/entries.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Identified, Ref } from "../ref.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import type { Covenant } from "../covenant/index.js";
import type { Equipment, Input as EquipmentInput } from "../equipment/index.js";
import type { SummonDefinition } from "../board/board.js";
import type { Garrison } from "../garrison/garrison.js";
import type { ResolvedOperator } from "arkbattle/content/operators/resolver.js";

export type ChessId = number & { readonly chess: unique symbol };

export type Tier = 1 | 2 | 3 | 4 | 5 | 6;

export type Form = "NORMAL" | "GOLDEN";

export interface FormDefinition {
    readonly id: string;
    readonly sellPrice: number;
    readonly equipmentSlots: number;
    readonly garrisons: readonly Garrison["definition"][];
    readonly summons: readonly SummonDefinition[];
}

export interface ChessDefinition {
    readonly type: "OPERATOR";
    readonly tier: Tier;
    readonly covenants: readonly Covenant[];
    readonly forms: Readonly<Record<Form, FormDefinition>>;
}

export interface Input {
    readonly definition: ChessDefinition;
    readonly form: Form;
}

export function isOperator(input: Input | EquipmentInput): input is Input {
    return input.definition.type === "OPERATOR";
}

export interface Chess extends Identified<{
    readonly player: Ref<PlayerState>;
    readonly id: ChessId;
}> {
    readonly definition: ChessDefinition;
    readonly form: Form;
    readonly equipment: readonly (Ref<Equipment> | null)[];
    readonly sellPrice: number;
    readonly operator: ResolvedOperator;
    readonly garrisons: readonly Garrison[];
}

export interface GainCountContext {
    readonly player: Ref<PlayerState>;
    readonly chess: Chess;
}

export type GainCount = (match: MatchState, context: GainCountContext) => number;

export interface State {
    readonly acquiring: ReadonlySet<ChessId>;
    readonly gainCount: readonly Contribution<GainCount>[];
    readonly roundGained: number;
    readonly roundSold: number;
    readonly roundPromotions: number;
}

const initialCounts = { roundGained: 0, roundSold: 0, roundPromotions: 0 };

export function initialize(): State {
    return { acquiring: new Set(), gainCount: [], ...initialCounts };
}

export function resetRound(self: State): State {
    if (self.roundGained === 0 && self.roundSold === 0 && self.roundPromotions === 0) {
        return self;
    }

    return { ...self, ...initialCounts };
}

export function setGainCountContribution(
    self: PlayerState,
    entry: Contribution<GainCount>,
): PlayerState {
    return replaceIn(self, ["chess", "gainCount"], entries.set(self.chess.gainCount, entry));
}

export function removeGainCountContribution(self: PlayerState, id: string): PlayerState {
    return replaceIn(self, ["chess", "gainCount"], entries.remove(self.chess.gainCount, id));
}

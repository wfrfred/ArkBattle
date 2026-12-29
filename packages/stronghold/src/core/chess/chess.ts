import * as entries from "arkbattle/core/common/collection/entries.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Identified, Ref } from "../ref.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Contribution } from "arkbattle/core/common/contribution.js";
import type { Covenant } from "../covenant/index.js";
import type { Equipment, Input as EquipmentInput } from "../equipment/index.js";
import type { PlacementDefinition, SummonDefinition } from "../board/board.js";
import type { GarrisonDefinition } from "../garrison.js";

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
}

export interface Input {
    readonly definition: ChessDefinition;
    readonly form: ChessForm;
}

export function isOperator(input: Input | EquipmentInput): input is Input {
    return input.definition.type === "OPERATOR";
}

export interface Chess extends Identified<{
    readonly player: Ref<PlayerState>;
    readonly id: ChessId;
}> {
    readonly definition: ChessDefinition;
    readonly form: ChessForm;
    readonly equipment: readonly (Ref<Equipment> | null)[];
    readonly sellPrice: number;
    readonly progress: ReadonlyMap<number, number>;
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

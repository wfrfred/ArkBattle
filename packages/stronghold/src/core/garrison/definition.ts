import type { PlacementSnapshot } from "../board/query.js";
import type { Chess } from "../chess/chess.js";
import type { Covenant } from "../covenant/index.js";
import type { MatchState } from "../match.js";
import type { Ref } from "../ref.js";
import type { Garrison } from "./garrison.js";

export interface TriggerContext {
    readonly path: readonly Ref<Garrison>[];
    readonly retriggered: boolean;
}

export interface SoldContext {
    readonly chess: Chess;
    readonly location:
        | { readonly type: "BENCH"; readonly index: number }
        | { readonly type: "FIELD"; readonly placement: PlacementSnapshot };
    readonly covenants: readonly Covenant[];
    readonly ordinal: number;
}

type Callback<S extends object> = (match: MatchState, self: Garrison<S>) => MatchState;

type Trigger<S extends object> = (
    match: MatchState,
    self: Garrison<S>,
    context: TriggerContext,
) => MatchState;

export interface Definition<S extends object = object> {
    readonly id: string;
    readonly location: "BOARD" | "BOARD_AND_BENCH";
    readonly initialize: (match: MatchState) => S;
    readonly onEnable?: Callback<S>;
    readonly onDisable?: Callback<S>;
    readonly onGain?: Trigger<S>;
    readonly onPreparationFinished?: Trigger<S>;
    readonly onSold?: (match: MatchState, self: Garrison<S>, context: SoldContext) => MatchState;
}

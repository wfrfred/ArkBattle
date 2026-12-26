import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Direction } from "arkbattle/core/geometry/direction.js";
import type { ChessId } from "./chess/chess.js";

export type FormationEntry =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "SUMMON"; readonly owner: ChessId; readonly summonId: string };

export interface Placement {
    readonly entry: FormationEntry;
    readonly tile: TilePosition;
    readonly direction: Direction;
}

export interface FormationState {
    readonly bench: readonly (FormationEntry | null)[];
    readonly placements: readonly Placement[];
    readonly deploymentLimit: number;
}

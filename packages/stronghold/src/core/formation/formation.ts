import type { Ref } from "../common/ref.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Direction } from "arkbattle/core/geometry/direction.js";
import type { ChessId } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";

export type FormationEntry =
    | { readonly type: "OPERATOR"; readonly chess: ChessId }
    | { readonly type: "SUMMON"; readonly owner: ChessId; readonly summonId: string };

export type PlacementId = number & { readonly placement: unique symbol };

export interface Placement {
    readonly id: PlacementId;
    readonly entry: FormationEntry;
    readonly tile: TilePosition;
    readonly direction: Direction;
}

export interface FormationState {
    readonly bench: readonly (FormationEntry | null)[];
    readonly placements: readonly Placement[];
    readonly deploymentLimit: number;
    readonly nextPlacementId: number;
}

export function emptyFormation(benchSize: number, deploymentLimit: number): FormationState {
    assertNonnegativeSafeInteger(benchSize, "bench size");
    assertNonnegativeSafeInteger(deploymentLimit, "deployment limit");

    return {
        bench: new Array<null>(benchSize).fill(null),
        placements: [],
        deploymentLimit,
        nextPlacementId: 0,
    };
}

export function sameEntry(a: FormationEntry, b: FormationEntry): boolean {
    return a.type === "OPERATOR"
        ? b.type === "OPERATOR" && a.chess === b.chess
        : b.type === "SUMMON" && a.owner === b.owner && a.summonId === b.summonId;
}

export function listPlacements(match: MatchState, player: Ref<PlayerState>): readonly Placement[] {
    return player.get(match)?.formation.placements ?? [];
}

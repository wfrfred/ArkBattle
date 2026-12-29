import type { Map as BattlefieldMap } from "arkbattle/core/battlefield/map/map.js";
import type { SiteCondition, State as TileState } from "arkbattle/core/battlefield/map/tile.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { Store } from "arkbattle/core/common/collection/store.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { Direction } from "arkbattle/core/geometry/direction.js";
import type { Slot } from "arkbattle/core/unit/capability/occupancy/capability.js";
import type { Chess } from "../chess/chess.js";
import type { Equipment } from "../equipment/equipment.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";

export interface Definition {
    readonly map: BattlefieldMap;
    readonly inArea: (player: Ref<PlayerState>, position: TilePosition) => boolean;
    readonly benchSize: number;
    readonly backpackSize: number;
    readonly initialDeploymentLimit: number;
}

export interface PlacementContext {
    readonly tile: TilePosition;
    readonly direction: Direction;
    readonly site: TileState;
    readonly owner: Pick<Placement, "tile" | "direction"> | null;
}

export interface PlacementDefinition {
    readonly position: Exclude<TileState["placement"], "NONE">;
    readonly slot: Slot;
    readonly deploymentCost: number;
    readonly allowsSiteCondition?: (condition: SiteCondition) => boolean;
    readonly accepts?: (context: PlacementContext) => boolean;
}

export interface SummonDefinition {
    readonly id: string;
    readonly limit: number;
    readonly range: readonly TilePosition[] | null;
    readonly placement: PlacementDefinition;
}

export type FormationUnit =
    | { readonly type: "OPERATOR"; readonly chess: Ref<Chess> }
    | {
          readonly type: "SUMMON";
          readonly owner: Ref<Chess>;
          readonly definition: SummonDefinition;
      };

export type PlacementId = number & { readonly placement: unique symbol };

export interface Placement {
    readonly id: PlacementId;
    readonly unit: FormationUnit;
    readonly tile: TilePosition;
    readonly direction: Direction;
}

export interface State {
    readonly definition: Definition;
    readonly chess: Store<Ref<Chess>, Chess>;
    readonly equipment: Store<Ref<Equipment>, Equipment>;
    readonly placements: readonly Placement[];
    readonly bench: readonly (FormationUnit | null)[];
    readonly backpack: readonly (Ref<Equipment> | null)[];
    readonly deploymentLimit: number;
    readonly nextChessId: number;
    readonly nextEquipmentId: number;
    readonly nextPlacementId: number;
}

export function initialize(definition: Definition): State {
    const { benchSize, backpackSize, initialDeploymentLimit } = definition;
    assertNonnegativeSafeInteger(benchSize, "bench size");
    assertNonnegativeSafeInteger(backpackSize, "backpack size");
    assertNonnegativeSafeInteger(initialDeploymentLimit, "deployment limit");

    return {
        definition,
        chess: Store.empty(),
        equipment: Store.empty(),
        placements: [],
        bench: new Array<null>(benchSize).fill(null),
        backpack: new Array<null>(backpackSize).fill(null),
        deploymentLimit: initialDeploymentLimit,
        nextChessId: 0,
        nextEquipmentId: 0,
        nextPlacementId: 0,
    };
}

export function sameUnit(a: FormationUnit, b: FormationUnit): boolean {
    return a.type === "OPERATOR"
        ? b.type === "OPERATOR" && a.chess === b.chess
        : b.type === "SUMMON" && a.owner === b.owner && a.definition === b.definition;
}

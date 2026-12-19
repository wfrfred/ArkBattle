import { ref, type Ref } from "../common/ref.js";
import type { TilePosition, WorldPosition } from "../geometry/coordinate.js";
import type { Direction } from "../geometry/direction.js";
import type { Side } from "../side.js";
import { hasProfessionDefinition } from "./capability/classification/profession.js";
import type { BaseProfession } from "./capability/classification/professions.js";
import { hasRankDefinition, type Rank } from "./capability/classification/rank.js";
import { hasSide } from "./capability/classification/side.js";
import { hasFacing, type Direction as FacingDirection } from "./capability/facing/capability.js";
import { hasLayer, resolveType, type Type as LayerType } from "./capability/layer/capability.js";
import { hasOccupancy, type Slot } from "./capability/occupancy/capability.js";
import type { DefinitionId, EndReason, Unit } from "./unit.js";

export interface UnitPoint {
    readonly unit: Ref<Unit>;
    readonly definitionId: DefinitionId;
    readonly position: WorldPosition;
    readonly side: Side | null;
    readonly layer: LayerType | null;
    readonly profession: BaseProfession | null;
    readonly rank: Rank | null;
    readonly facing: FacingDirection | null;
    readonly occupancy: {
        readonly tile: TilePosition;
        readonly slot: Slot;
        readonly direction: Direction | null;
    } | null;
}

export function eventPoint(self: Unit): UnitPoint {
    const { definition } = self;

    return {
        unit: ref(self),
        definitionId: definition.id,
        position: self.position,
        side: hasSide(self) ? self.side.value : null,
        layer: hasLayer(self) ? resolveType(self) : null,
        profession: hasProfessionDefinition(definition) ? definition.profession.base : null,
        rank: hasRankDefinition(definition) ? definition.rank.value : null,
        facing: hasFacing(self) ? self.facing.direction : null,
        occupancy: hasOccupancy(self)
            ? {
                  tile: self.occupancy.tile,
                  slot: self.definition.occupancy.slot,
                  direction: self.occupancy.direction,
              }
            : null,
    };
}

export type Event = {
    readonly tick: number;
} & (
    | { readonly type: "UNIT_ENTERED"; readonly unit: Ref<Unit>; readonly position: WorldPosition }
    | {
          readonly type: "UNIT_RELOCATED";
          readonly unit: Ref<Unit>;
          readonly from: WorldPosition;
          readonly to: WorldPosition;
      }
    | (UnitPoint & { readonly type: "UNIT_REMOVED"; readonly reason: EndReason })
);

import type { Ref } from "../common/ref.js";
import type { WorldPosition } from "../geometry/coordinate.js";
import type { Side } from "../side.js";
import type { Type as LayerType } from "./capability/layer/capability.js";
import type { DefinitionId, EndReason, Unit } from "./unit.js";

export type Event = {
    readonly tick: number;
    readonly unit: Ref<Unit>;
} & (
    | { readonly type: "UNIT_ENTERED"; readonly position: WorldPosition }
    | { readonly type: "UNIT_RELOCATED"; readonly from: WorldPosition; readonly to: WorldPosition }
    | {
          readonly type: "UNIT_REMOVED";
          readonly definitionId: DefinitionId;
          readonly side: Side | null;
          readonly layer: LayerType | null;
          readonly reason: EndReason;
          readonly position: WorldPosition;
      }
);

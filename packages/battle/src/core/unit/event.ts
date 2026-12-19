import type { Ref } from "../common/ref.js";
import type { WorldPosition } from "../geometry/coordinate.js";
import type { EndReason, Unit } from "./unit.js";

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
    | { readonly type: "UNIT_REMOVED"; readonly unit: Unit; readonly reason: EndReason }
);

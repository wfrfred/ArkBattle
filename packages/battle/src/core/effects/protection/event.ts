import type { Ref } from "../../common/ref.js";
import type { WorldPosition } from "../../geometry/coordinate.js";
import type { BarrierEffect } from "./barrier.js";

export interface Event {
    readonly type: "BARRIER_ABSORBED";
    readonly barrier: Ref<BarrierEffect>;
    readonly amount: number;
    readonly position: WorldPosition;
    readonly tick: number;
}

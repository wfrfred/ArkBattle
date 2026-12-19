import type { WorldPosition } from "../../../geometry/coordinate.js";
import type { Ref } from "../../../common/ref.js";
import type { Unit } from "../../unit.js";
import type { Type } from "./capability.js";

export interface Event {
    readonly type: "ELEMENTAL_BURST";
    readonly unit: Ref<Unit>;
    readonly elementType: Type;
    readonly position: WorldPosition;
    readonly tick: number;
}

import type { Ref } from "../../../common/ref.js";
import type { WorldPosition } from "../../../geometry/coordinate.js";
import type { Unit } from "../../unit.js";

export type Event = {
    readonly tick: number;
    readonly unit: Ref<Unit>;
    readonly position: WorldPosition;
} & ({ readonly type: "UNIT_DISAPPEARED" } | { readonly type: "UNIT_APPEARED" });

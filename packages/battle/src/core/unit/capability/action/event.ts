import type { Id as UnitId } from "../../unit.js";

export interface Event {
    readonly sourceUnitId: UnitId;
    readonly tick: number;
    readonly type: "ACTION_RELEASED" | "ACTION_FINISHED" | "ACTION_CANCELLED";
}

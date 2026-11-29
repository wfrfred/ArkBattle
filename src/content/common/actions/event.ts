import { defineEvent } from "../../../core/battle/index.js";
import type { Id as UnitId } from "../../../core/unit/index.js";

export const attackStarted = defineEvent<{
    readonly sourceUnitId: UnitId;
    readonly targetUnitId: UnitId;
}>("attack.started");

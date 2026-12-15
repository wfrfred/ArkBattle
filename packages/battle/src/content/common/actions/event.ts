import { defineEvent } from "../../../core/battle/index.js";
import type { Id as UnitId } from "../../../core/unit/index.js";

export const attackStarted = defineEvent<{
    readonly sourceUnitId: UnitId;
    readonly targetUnitId: UnitId;
}>("attack.started");

export const skillStartupStarted = defineEvent<{
    readonly sourceUnitId: UnitId;
}>("skill.startup.started");

export const skillStartupEnded = defineEvent<{
    readonly sourceUnitId: UnitId;
}>("skill.startup.ended");

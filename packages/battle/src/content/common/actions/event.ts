import { defineContentEvent } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { ExecutionRef } from "../../../core/unit/capability/action/index.js";
import type { Unit } from "../../../core/unit/index.js";

export const attackStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
    readonly target: Ref<Unit>;
}>("attack.started");

export const skillStartupStarted = defineContentEvent<{
    readonly execution: ExecutionRef;
}>("skill.startup.started");

export const skillStartupEnded = defineContentEvent<{
    readonly execution: ExecutionRef;
}>("skill.startup.ended");

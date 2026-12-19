import type { ExecutionRef } from "./execution.js";

interface ExecutionEvent {
    readonly execution: ExecutionRef;
    readonly tick: number;
}

export type Event =
    | (ExecutionEvent & { readonly type: "ACTION_RELEASED"; readonly triggerIndex: number })
    | (ExecutionEvent & { readonly type: "ACTION_FINISHED" })
    | (ExecutionEvent & { readonly type: "ACTION_CANCELLED" });

import type { WorldPosition } from "../../../geometry/coordinate.js";
import type { ActivationRef, End } from "./activation.js";

interface ActivationEvent {
    readonly activation: ActivationRef;
    readonly skillId: string;
    readonly position: WorldPosition;
    readonly tick: number;
}

export type Event =
    | (ActivationEvent & { readonly type: "SKILL_ACTIVATED" })
    | (ActivationEvent & { readonly type: "SKILL_ENDED"; readonly end: End["type"] });

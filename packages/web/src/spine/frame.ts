import type { UnitLayer, WorldCoord } from "../scene/index.js";

/** Presentation-only inputs. Neither the renderer nor the resource loader depends on Core. */
export interface SpineUnitFrame {
    readonly unitKey: string;
    readonly attackIntervalSeconds: number | null;
    /** Zero-based index in the local asset manifest, when known by the caller. */
    readonly skillSlot: number | null;
    /** For seeking into a skill whose opening may have played before activation. */
    readonly skillActivation?: {
        readonly startedAtSeconds: number;
        readonly afterStartup: boolean;
    };
    readonly moving: boolean;
}

export type SpineCueType =
    | "ATTACK_STARTED"
    | "ACTION_CANCELLED"
    | "SKILL_STARTUP_STARTED"
    | "SKILL_STARTUP_ENDED"
    | "SKILL_ACTIVATED"
    | "SKILL_ENDED"
    | "DEPLOYED"
    | "REMOVED";

interface CueTiming {
    readonly unitKey: string;
    /** Simulation time, in seconds. Cues are delivered once, in settlement order. */
    readonly timeSeconds: number;
}

export type SpineCue = CueTiming &
    (
        | { readonly type: Exclude<SpineCueType, "REMOVED" | "SKILL_ENDED"> }
        | { readonly type: "SKILL_ENDED"; readonly end?: "FINISHED" | "CANCELLED" }
        | {
              readonly type: "REMOVED";
              readonly death: boolean;
              readonly position: WorldCoord;
              readonly definitionId: string;
              readonly layer: UnitLayer | null;
          }
    );

export interface SpineFrame {
    readonly timeSeconds: number;
    /** Changes on seek, reset or timeline fork; old transient animation is discarded. */
    readonly revision: number;
    readonly units: readonly SpineUnitFrame[];
    readonly cues: readonly SpineCue[];
}

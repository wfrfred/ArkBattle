import type { UnitLayer, WorldCoord } from "../scene/index.js";

/** Presentation-only inputs. Neither the renderer nor the resource loader depends on Core. */
export interface SpineUnitFrame {
    readonly unitKey: string;
    readonly mode?: string | null;
    readonly skillId?: string | null;
    readonly skillStage?: number;
    readonly pendingAttack?: { readonly actionId: string; readonly variant: string };
    readonly attackIntervalSeconds: number | null;
    /** Zero-based index in the local asset manifest, when known by the caller. */
    readonly skillSlot: number | null;
    readonly moving: boolean;
}

interface CueTiming {
    readonly unitKey: string;
    /** Simulation time, in seconds. Cues are delivered once, in settlement order. */
    readonly timeSeconds: number;
}

export interface ActionStartCue {
    readonly actionId?: string;
    readonly mode?: string | null;
    readonly variant?: string | null;
    readonly normalAttack?: boolean;
    readonly hasBegin?: boolean;
    readonly timeFactor?: number;
}

export type SpineCue = CueTiming &
    (
        | {
              readonly type:
                  | "DEPLOYED"
                  | "ACTION_RELEASED"
                  | "ACTION_CANCELLED"
                  | "ACTION_FINISHED"
                  | "SKILL_STARTUP_STARTED"
                  | "SKILL_STARTUP_ENDED"
                  | "SKILL_ACTIVATED";
          }
        | (ActionStartCue & { readonly type: "ATTACK_STARTED" })
        | (ActionStartCue & { readonly type: "ACTION_STARTED" })
        | { readonly type: "MODE_TRANSITION"; readonly mode: string }
        | {
              readonly type: "ATTACK_BODY_STARTED";
              readonly actionId: string;
              readonly normalAttack: boolean;
              readonly timeFactor: number;
          }
        | { readonly type: "SKILL_STAGE_STARTED"; readonly index: number }
        | { readonly type: "SKILL_ENDED"; readonly end?: "FINISHED" | "CANCELLED" }
        | {
              readonly type: "REMOVED";
              readonly death: boolean;
              readonly position: WorldCoord;
              readonly definitionId: string;
              readonly layer: UnitLayer | null;
          }
    );

export type SpineCueType = SpineCue["type"];

export interface SpineFrame {
    readonly timeSeconds: number;
    /** Changes on seek, reset or timeline fork; old transient animation is discarded. */
    readonly revision: number;
    readonly units: readonly SpineUnitFrame[];
    readonly cues: readonly SpineCue[];
}

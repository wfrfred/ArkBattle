/** Presentation-only inputs. Neither the renderer nor the resource loader depends on Core. */
export interface SpineUnitFrame {
    readonly unitKey: string;
    readonly attackIntervalSeconds: number | null;
    /** Zero-based index in the local asset manifest, when known by the caller. */
    readonly skillSlot: number | null;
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

export interface SpineCue {
    readonly type: SpineCueType;
    readonly unitKey: string;
    /** Simulation time, in seconds. Cues are delivered once, in settlement order. */
    readonly timeSeconds: number;
    readonly death?: boolean;
}

export interface SpineFrame {
    readonly timeSeconds: number;
    /** Changes on seek, reset or timeline fork; old transient animation is discarded. */
    readonly revision: number;
    readonly units: readonly SpineUnitFrame[];
    readonly cues: readonly SpineCue[];
    /** Launch seconds by projectile key, including ticks batched into one display frame. */
    readonly launchTimes?: Readonly<Record<string, number>>;
}

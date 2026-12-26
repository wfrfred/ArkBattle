import type { FacingDirection, TileCoord, WorldCoord } from "./board.js";

export type UnitSide = "ALLY" | "ENEMY" | "NEUTRAL";

export type UnitRole = "OPERATOR" | "ENEMY" | "DEVICE" | "SUMMON" | "OTHER";

export type UnitLayer = "GROUND" | "AIR";

export type OccupancySlot = "OCCUPANT" | "SUPPORT";

export type UnitVisualKind = UnitRole | "PLATFORM" | "CRATE" | "PROJECTILE";

export type UnitStatus =
    | { readonly kind: "STUN" }
    | { readonly kind: "BIND" }
    | { readonly kind: "SLUGGISH" }
    | { readonly kind: "COLD" }
    | { readonly kind: "FROZEN" }
    | { readonly kind: "SILENCE" }
    | { readonly kind: "DISARM" }
    | { readonly kind: "LIFTOFF" }
    | { readonly kind: "INVINCIBLE" }
    | { readonly kind: "INVISIBLE" }
    | { readonly kind: "CAMOUFLAGE" }
    | { readonly kind: "HEAL_FREE" }
    | { readonly kind: "SHIELD" }
    | { readonly kind: "BARRIER"; readonly amount: number };

export interface HpView {
    readonly current: number;
    readonly max: number;
    readonly alwaysShow?: boolean;
}

export interface GiantBossHud {
    readonly offset: readonly [x: number, y: number];
    readonly scaleX: number;
}

export interface SpView {
    readonly current: number;
    readonly max: number;
    /** Fraction of the next point earned by the natural recovery timer. */
    readonly recoveryProgress?: number;
    readonly asAmmo?: boolean;
    /** Current cost per charge, or null for a fixed SP pool. */
    readonly cost: number | null;
}

export type ActivationView =
    | { readonly type: "TIME"; readonly remainingTicks: number; readonly totalTicks: number }
    | { readonly type: "AMMO"; readonly remaining: number; readonly initial: number }
    | { readonly type: "INFINITE" };

export interface SkillView {
    readonly sp: SpView | null;
    readonly activation: ActivationView | null;
    readonly startup: boolean;
    readonly canActivate: boolean;
    readonly trigger: "MANUAL" | "AUTO" | "PASSIVE" | null;
}

export type EpView =
    | {
          readonly phase: "INJURY";
          readonly type: string;
          readonly current: number;
          readonly max: number;
      }
    | {
          readonly phase: "BURST";
          readonly type: string;
          readonly remaining: number;
          readonly duration: number;
      };

/**
 * Pure per-tick snapshot of a unit, without transient cosmetic animation cues.
 * Preserves Occupancy's 4-way deployDirection separately from Facing's horizontalFacing.
 */
export interface UnitSnapshot {
    readonly key: string;
    readonly id: number | null;
    readonly definitionId: string;
    readonly label: string;
    readonly side: UnitSide;
    readonly role: UnitRole;
    readonly rank: "NORMAL" | "ELITE" | "BOSS" | null;
    readonly visualKind: UnitVisualKind;
    readonly occupancySlot: OccupancySlot | null;
    readonly profession: string | null;
    readonly layer: UnitLayer;
    readonly position: WorldCoord;
    readonly tile: TileCoord | null;
    readonly deployDirection: FacingDirection | null;
    readonly horizontalFacing: "LEFT" | "RIGHT" | null;
    readonly present: boolean;
    readonly radius: number;
    readonly hp: HpView | null;
    readonly giantBossHud?: GiantBossHud & { readonly elapsedSeconds?: number };
    readonly skill: SkillView | null;
    readonly ep: EpView | null;
    readonly bodyEffect?: string;
    readonly loopEffects?: readonly string[];
    readonly statuses: readonly UnitStatus[];
    readonly draggable: boolean;
}

/**
 * Interpolated unit view consumed by renderers (snapshot + transient visual cues).
 */
export interface UnitView extends UnitSnapshot {
    readonly preview?: "PLAN" | "GHOST";
    readonly clip?: ClipSample;
    readonly supported?: boolean;
    readonly attackPulse: number;
    readonly hitFlash: number;
}

export interface ProjectileSnapshot {
    readonly key: string;
    readonly position: WorldCoord;
    readonly side: UnitSide;
    readonly kind: string;
    readonly area?: {
        readonly startedAtSeconds: number;
        readonly origins: readonly WorldCoord[];
    };
    readonly linked?: boolean;
    readonly sourceKey?: string;
    readonly targetKey?: string;
}

export interface ProjectileView extends ProjectileSnapshot {
    readonly launchSource?: UnitAnchor;
    readonly launchPose?: "strike" | "current";
    readonly boundaries?: readonly ProjectileBoundary[];
    readonly launchTimeSeconds?: number;
    readonly launchPosition?: WorldCoord;
    readonly previousPosition: WorldCoord;
}

export type FloatingEventTone =
    "PHYSICAL" | "ARTS" | "TRUE" | "ELEMENTAL" | "HEAL" | "SKILL" | "BURST" | "BARRIER";

export interface ClipSample {
    readonly name: string;
    readonly loop: boolean;
    readonly localSeconds: number;
}

export type UnitAnchor = Pick<
    UnitSnapshot,
    "position" | "layer" | "role" | "side" | "tile" | "occupancySlot"
> &
    Partial<Pick<UnitSnapshot, "key" | "definitionId" | "deployDirection" | "horizontalFacing">> & {
        readonly clip?: ClipSample;
        readonly supported?: boolean;
        readonly attackIndex?: number;
    };

export interface ProjectileBoundary {
    readonly tick: number;
    readonly position: WorldCoord;
    readonly target: UnitAnchor | null;
}

export interface EffectMount {
    readonly spawn?: string;
    readonly follow?: string;
    readonly rotate?: string;
    readonly useBodyRotation?: boolean;
    readonly leftIsDefault?: boolean;
    readonly holdByOwner?: boolean;
    readonly followScaleSign?: boolean;
    readonly flipFrom?: "LEFT" | "RIGHT";
    readonly followScale?: boolean;
    readonly keepOriginRotation?: boolean;
    readonly scaleMultiplier?: number;
    readonly overwriteHeight?: boolean;
    readonly heightOffset?: number;
}

export interface EffectBurst {
    readonly sequence: number;
    readonly timeSeconds: number;
    readonly source:
        | "prefab"
        | "hits"
        | "deaths"
        | "projectileStarts"
        | "projectileTargetStarts"
        | "projectileHits"
        | "projectileArrivals";
    readonly key: string;
    readonly position: WorldCoord;
    readonly target: UnitAnchor | null;
    readonly mount: "root" | "hit" | EffectMount;
}

export interface EffectAttachment {
    readonly key: string;
    readonly effect: string;
    readonly unit: UnitAnchor;
    readonly mount?: EffectMount;
    readonly startedAtSeconds?: number;
}

export interface FloatingEventView {
    readonly id: string;
    readonly position: WorldCoord;
    readonly text: string;
    readonly tone: FloatingEventTone;
    readonly progress: number;
}

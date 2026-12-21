import type { FacingDirection, TileCoord, WorldCoord } from "./board.js";

export type UnitSide = "ALLY" | "ENEMY" | "NEUTRAL";

export type UnitRole = "OPERATOR" | "ENEMY" | "DEVICE" | "SUMMON" | "OTHER";

export type UnitLayer = "GROUND" | "AIR";

export type OccupancySlot = "OCCUPANT" | "SUPPORT";

export type UnitVisualKind =
    "OPERATOR" | "ENEMY" | "SUMMON" | "PLATFORM" | "CRATE" | "DEVICE" | "OTHER";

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
    readonly requirement: number | null;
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
    readonly attackPulse: number;
    readonly hitFlash: number;
}

export interface ProjectileSnapshot {
    readonly key: string;
    readonly position: WorldCoord;
    readonly side: UnitSide;
    readonly kind: string;
    readonly sourceKey?: string;
    readonly targetKey?: string;
}

export interface ProjectileView extends ProjectileSnapshot {
    readonly launchTimeSeconds?: number;
    readonly launchPosition?: WorldCoord;
    readonly previousPosition: WorldCoord;
}

export type FloatingEventTone =
    "PHYSICAL" | "ARTS" | "TRUE" | "ELEMENTAL" | "HEAL" | "SKILL" | "BURST" | "BARRIER";

export type UnitAnchor = Pick<
    UnitSnapshot,
    "position" | "layer" | "role" | "side" | "tile" | "occupancySlot"
> &
    Partial<Pick<UnitSnapshot, "key" | "definitionId" | "deployDirection" | "horizontalFacing">>;

export type ImpactEvent =
    | {
          readonly type: "PROJECTILE_IMPACT";
          readonly projectileKey: string;
          readonly kind: string;
          readonly position: WorldCoord;
          readonly target: UnitAnchor | null;
      }
    | {
          readonly type: "UNIT_EFFECT";
          readonly effect: string;
          readonly target: UnitAnchor;
      }
    | {
          readonly type: "IMPACT";
          readonly target: UnitAnchor;
          readonly kind: "PHYSICAL" | "ARTS" | "TRUE" | "ELEMENTAL" | "HEAL";
      };

/** Discrete presentation event emitted by a single simulation tick. */
export type SceneEvent =
    | ImpactEvent
    | {
          readonly type: "UNIT_RELOCATED" | "UNIT_APPEARED" | "UNIT_DISAPPEARED";
          readonly unitKey: string;
          readonly position: WorldCoord;
      }
    | {
          readonly type: "PROJECTILE_LAUNCHED";
          readonly kind: string;
          readonly projectileKey: string;
          readonly sourceKey: string | null;
          readonly timeSeconds: number;
          readonly position: WorldCoord;
      }
    | {
          readonly type: "PROJECTILE_ENDED";
          readonly projectileKey: string;
          readonly position: WorldCoord;
          readonly kind: string;
          readonly reason: string;
      }
    | {
          readonly type: "FLOATING_TEXT";
          readonly position: WorldCoord;
          readonly text: string;
          readonly tone: FloatingEventTone;
      }
    | {
          readonly type: "UNIT_HIT";
          readonly unitKey: string;
      }
    | {
          readonly type: "UNIT_ACTION_RELEASED";
          readonly unitKey: string;
      };

export interface FloatingEventView {
    readonly id: string;
    readonly position: WorldCoord;
    readonly text: string;
    readonly tone: FloatingEventTone;
    readonly progress: number;
}

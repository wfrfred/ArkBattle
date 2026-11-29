import type { FacingDirection, TileCoord, WorldCoord } from "./board.js";

export type UnitSide = "ALLY" | "ENEMY" | "NEUTRAL";

export type UnitRole = "OPERATOR" | "ENEMY" | "DEVICE" | "SUMMON" | "OTHER";

export type UnitLayer = "GROUND" | "AIR";

export type OccupancySlot = "OCCUPANT" | "SUPPORT";

export type UnitVisualKind =
    | "OPERATOR"
    | "ENEMY"
    | "SUMMON"
    | "PLATFORM"
    | "CRATE"
    | "DEVICE"
    | "OTHER";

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
    | { readonly kind: "SHIELD"; readonly charges: number | null }
    | { readonly kind: "BARRIER"; readonly amount: number };

export interface HpView {
    readonly current: number;
    readonly max: number;
}

export interface SpView {
    readonly current: number;
    readonly cost: number;
    readonly max: number;
    readonly active: boolean;
    readonly trigger: "MANUAL" | "AUTO" | "PASSIVE" | null;
}

export interface EpView {
    readonly ratio: number;
    readonly type: string | null;
    readonly bursting: boolean;
}

export interface BlockView {
    readonly current: number;
    readonly capacity: number;
}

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
    readonly sp: SpView | null;
    readonly ep: EpView | null;
    readonly block: BlockView | null;
    readonly statuses: readonly UnitStatus[];
    readonly draggable: boolean;
}

/**
 * Interpolated unit view consumed by renderers (snapshot + transient visual cues).
 */
export interface UnitView extends UnitSnapshot {
    readonly attackPulse: number;
    readonly hitFlash: number;
}

export interface ProjectileSnapshot {
    readonly key: string;
    readonly position: WorldCoord;
    readonly side: UnitSide;
    readonly kind: string;
}

export interface ProjectileView extends ProjectileSnapshot {
    readonly previousPosition: WorldCoord;
}

export interface BlockLinkView {
    readonly key: string;
    readonly from: WorldCoord;
    readonly to: WorldCoord;
}

export type FloatingEventTone =
    | "PHYSICAL"
    | "ARTS"
    | "TRUE"
    | "ELEMENTAL"
    | "HEAL"
    | "SKILL"
    | "BURST";

/** Discrete presentation event emitted by a single simulation tick. */
export type SceneEvent =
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

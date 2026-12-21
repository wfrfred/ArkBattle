// Public reusable stage library entry for ArkBattle's controlled 3D battlefield.
// Zero dependency on ArkBattle Core or Preact: only depends on Three.js.

export * from "./scene/index.js";
export * from "./stage/index.js";
export { BoardPresentation } from "./presentation/board.js";
export { Player, type Playback, type PlaybackPlan } from "./presentation/player.js";
export type { AnimKey, AnimationBinding, Clip, TransitionTable } from "./presentation/bindings.js";
export type { AnimationModel, ClipLibrary, ResolveAnimation } from "./presentation/model.js";
export type {
    AbilityEffects,
    BoundEffect,
    CastEffect,
    HitEffect,
    UnitEffectBinding,
    ResolveEffects,
} from "./presentation/effects.js";

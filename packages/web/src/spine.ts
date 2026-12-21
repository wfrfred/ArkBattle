// Optional AUE-backed Spine compatibility entry, independent of Core.
export {
    SpineUnitRenderer,
    type SpineRendererOptions,
    type SpinePreload,
} from "./spine/unit-renderer.js";
export {
    loadSpineResources,
    type SpineResources,
    type SpineResource,
    type SpineMount,
    type SpineMountGroup,
    type SpineMounts,
    type SpineUnitResources,
    type SpineAnimations,
    type SpineAnimation,
    type SpineAnimationSequence,
    type SpineBounds,
} from "./spine/resources.js";
export type { SpineActor, SpineClips, SpineRuntime } from "./spine/runtime.js";
export type { AnimationBinding as SpineBinding } from "./presentation/bindings.js";

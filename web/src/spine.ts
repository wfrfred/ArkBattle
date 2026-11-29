// Optional asset compatibility entry. No Core, Pixi or Spine bundle dependency.
export { SpineUnitRenderer, type SpineRendererOptions } from "./spine/unit-renderer.js";
export {
    loadSpineResources,
    type SpineResources,
    type SpineResource,
    type SpineUnitResources,
    type SpineAnimations,
    type SpineAnimation,
    type SpineAnimationSequence,
    type SpineBounds,
} from "./spine/resources.js";
export type { SpineActor, SpineRuntime } from "./spine/pixi-runtime.js";
export type { SpineFrame, SpineUnitFrame, SpineCue, SpineCueType } from "./spine/frame.js";

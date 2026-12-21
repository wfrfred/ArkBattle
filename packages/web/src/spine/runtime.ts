import type * as THREE from "three";
import type { ClipSample } from "../scene/index.js";
import type { SpineResource } from "./resources.js";

export interface SpineActor {
    readonly object: THREE.Object3D;
    /** Stable idle-pose top in camera-facing world units, measured from the feet. */
    readonly headHeight: number;
    /** World-space bone origin after render(camera), at the sample or its first hit. */
    bonePosition?(name: string, pose: "current" | "strike"): THREE.Vector3 | null;
    /** Sample independently at the actor's current origin, preserving the displayed pose. */
    bonePositionAt?(
        name: string,
        pose: "current" | "strike",
        clip: ClipSample,
        mirror: boolean,
    ): THREE.Vector3 | null;
    sample(clip: ClipSample): void;
    setFacing(mirror: boolean): void;
    setVisible(visible: boolean): void;
    setOpacity(opacity: number): void;
    dispose(): void;
}

export interface SpineClips {
    duration(name: string): number | undefined;
}

export interface SpineRuntime {
    /** Replace the models held for future actors. Missing assets are optional. */
    preload?(resources: readonly SpineResource[]): Promise<void>;
    /** Preloaded models must expose clip lengths synchronously, before creating any actor. */
    resolveClips?(
        resource: SpineResource,
    ): SpineClips | undefined | Promise<SpineClips | undefined>;
    create(resource: SpineResource): Promise<SpineActor>;
    render(camera?: THREE.Camera): void;
    dispose(): void;
}

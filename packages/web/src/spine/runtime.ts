import type * as THREE from "three";
import type { SpineResource } from "./resources.js";

export interface SpineActor {
    readonly object: THREE.Object3D;
    /** Stable idle-pose top in camera-facing world units, measured from the feet. */
    readonly headHeight: number;
    /** World-space bone origin after render(camera), at playback time or the clip's first hit. */
    bonePosition?(name: string, pose: "current" | "strike"): THREE.Vector3 | null;
    animationDuration(name: string): number | undefined;
    /** OnAttack event times in seconds, including events at the start of the clip. */
    animationHits?(name: string): readonly number[];
    play(name: string, loop: boolean, timeScale?: number, startAtSeconds?: number): boolean;
    advance(deltaSeconds: number): void;
    setFacing(mirror: boolean): void;
    setVisible(visible: boolean): void;
    setOpacity(opacity: number): void;
    dispose(): void;
}

export interface SpineRuntime {
    /** Replace the models held for future actors. Missing assets are optional. */
    preload?(resources: readonly SpineResource[]): Promise<void>;
    create(resource: SpineResource): Promise<SpineActor>;
    render(camera?: THREE.Camera): void;
    dispose(): void;
}

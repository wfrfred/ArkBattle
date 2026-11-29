import type * as THREE from "three";
import type { SpineResource } from "./resources.js";

export interface SpineActor {
    readonly object: THREE.Object3D;
    /** Stable idle-pose top in camera-facing world units, measured from the feet. */
    readonly headHeight: number;
    animationDuration(name: string): number | undefined;
    play(name: string, loop: boolean, timeScale?: number, startAtSeconds?: number): boolean;
    advance(deltaSeconds: number): void;
    setFacing(mirror: boolean): void;
    setVisible(visible: boolean): void;
    setOpacity(opacity: number): void;
    dispose(): void;
}

export interface SpineRuntime {
    create(resource: SpineResource): Promise<SpineActor>;
    render(camera?: THREE.Camera): void;
    dispose(): void;
}

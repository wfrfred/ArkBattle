import { FrameData, type CameraBasis, type DrawItem } from "@stronghold/geom";
import { FxGL } from "@stronghold/gl";
import type { Effect } from "@stronghold/effect";
import * as THREE from "three";
import type { FxAssets } from "./assets.js";

// Unity battle (east, north, down) to Three.js (east, up, south).
const UNITY_TO_THREE = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 1);

function byDrawOrder(a: DrawItem, b: DrawItem): number {
    return a.layer - b.layer || a.order - b.order || a.queue - b.queue || b.dist - a.dist;
}

export class FxFrame {
    readonly ground: DrawItem[] = [];
    readonly over: DrawItem[] = [];
    disabled = false;
    private readonly data = new FrameData();
    private readonly vp = new Float32Array(16);
    private readonly view = new THREE.Matrix4();
    private readonly basis: CameraBasis = { right: [], up: [], fwd: [], pos: [], tanHalf: 0 };
    private time = 0;
    private number = 0;
    private uploaded = false;
    private canvas: HTMLCanvasElement | undefined;
    private gpu: FxGL | undefined;

    begin(camera: THREE.Camera, time: number): void {
        this.time = time;
        this.number++;
        this.data.reset();
        this.ground.length = 0;
        this.over.length = 0;
        this.uploaded = false;
        this.view
            .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            .multiply(UNITY_TO_THREE)
            .toArray(this.vp);

        const m = camera.matrixWorld.elements;
        this.basis.right = [m[0], -m[2], -m[1]];
        this.basis.up = [m[4], -m[6], -m[5]];
        this.basis.fwd = [-m[8], m[10], m[9]];
        this.basis.pos = [m[12], -m[14], -m[13]];
        this.basis.tanHalf = 1 / camera.projectionMatrix.elements[5];
    }

    collect(effect: Effect, terrain: boolean): boolean {
        const before = this.ground.length + this.over.length;
        effect.collect(
            this.basis,
            this.data,
            (item) => {
                const behind = terrain || item.ground || item.unitBack;
                (behind ? this.ground : this.over).push(item);
            },
            this.number,
        );
        return this.ground.length + this.over.length > before;
    }

    private readonly contextLost = () => {
        this.gpu = undefined;
        this.uploaded = false;
        this.disabled = false;
    };

    draw(renderer: THREE.WebGLRenderer, layer: "ground" | "over", assets: FxAssets): void {
        const items = this[layer];
        if (this.disabled || !items.length) {
            return;
        }
        const gl = renderer.getContext();
        if (!("bindVertexArray" in gl) || gl.isContextLost()) {
            return;
        }

        if (this.canvas !== renderer.domElement) {
            this.dispose();
            this.canvas = renderer.domElement;
            this.canvas.addEventListener("webglcontextlost", this.contextLost);
        }
        try {
            this.gpu ??= new FxGL(gl, assets);
            if (!this.uploaded) {
                this.gpu.upload(this.data);
                this.uploaded = true;
            }
            this.gpu.draw(items.sort(byDrawOrder), {
                vp: this.vp,
                cam: this.basis.pos,
                time: this.time,
                half: false,
                pass: this.number * 2 + (layer === "over" ? 1 : 0),
            });
        } catch (error) {
            this.disabled = true;
            this.ground.length = 0;
            this.over.length = 0;
            console.warn("FX disabled after a WebGL failure", error);
        } finally {
            renderer.resetState();
        }
    }

    dispose(): void {
        this.canvas?.removeEventListener("webglcontextlost", this.contextLost);
        this.canvas = undefined;
        this.gpu?.destroy();
        this.contextLost();
    }
}

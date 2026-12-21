declare module "@stronghold/library" {
    export function builtinMesh(name: string): object | null;
    export function normalizeMesh(data: unknown): object | null;
}

declare module "@stronghold/effect" {
    import type { CameraBasis, DrawItem, FrameData } from "@stronghold/geom";

    export interface Definition {
        readonly textures: readonly string[];
        readonly rotY: number;
        readonly isLoop: boolean;
        readonly delayToPlay: number;
        readonly stats: { readonly duration?: number };
    }

    export function compileEffect(descriptor: object, lib: object): Definition;

    export class Effect {
        constructor(def: Definition, options: { lib: object; seed: number });
        readonly def: Definition;
        readonly done: boolean;
        readonly state: "play" | "stopping" | "linger" | "done";
        readonly loc: Float32Array;
        readonly anchor: readonly [number, number, number];
        readonly world: readonly Float32Array[];
        ttl: number;
        place(placement: object): void;
        update(seconds: number): void;
        stop(options?: { hit: boolean }): void;
        collect(
            camera: CameraBasis,
            frame: FrameData,
            sink: (item: DrawItem) => void,
            frameNo: number,
        ): void;
    }
}

declare module "@stronghold/geom" {
    export interface DrawItem {
        readonly node: number;
        readonly layer: number;
        readonly order: number;
        readonly queue: number;
        readonly dist: number;
        readonly ground: boolean;
        readonly unitBack?: boolean;
    }

    export interface CameraBasis {
        right: number[];
        up: number[];
        fwd: [number, number, number];
        pos: number[];
        tanHalf: number;
    }

    export class FrameData {
        reset(): void;
    }
}

declare module "@stronghold/gl" {
    export class FxGL {
        constructor(context: WebGL2RenderingContext, lib: object);
        upload(data: import("@stronghold/geom").FrameData): void;
        draw(
            items: readonly import("@stronghold/geom").DrawItem[],
            frame: {
                vp: Float32Array;
                cam: number[];
                time: number;
                half: boolean;
                pass: number;
            },
        ): void;
        destroy(): void;
    }
}

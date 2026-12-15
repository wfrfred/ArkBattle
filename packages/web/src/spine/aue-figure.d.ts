/** Minimal declarations for the pinned AUE v0.1.4 source modules. */
declare module "@aue/spine" {
    export function readAtlas(text: string): {
        readonly pages: readonly {
            readonly name: string;
            readonly width: number;
            readonly height: number;
        }[];
    };
}

declare module "@aue/figure" {
    import type { BufferGeometry, Mesh, ShaderMaterial, Texture } from "three";

    export const SKELETON_SCALE: number;

    export interface Model {
        readonly skeleton: object;
        readonly atlas: object;
        readonly textures: readonly Texture[];
        readonly pma: boolean;
        readonly scale?: readonly [number, number];
    }

    export interface Figure {
        readonly object: Mesh<BufferGeometry, ShaderMaterial[]>;
        readonly animations: readonly string[];
        duration(name: string): number;
        hit(name: string): number;
        show(name: string, time: number, loop: boolean, flip: boolean): void;
        dispose(): void;
    }

    export function spineModel(
        skeleton: Uint8Array,
        atlasText: string,
        textures: Map<string, Texture>,
        pma: boolean,
    ): Model;
    export function createFigure(model: Model, scale?: number): Figure;
}

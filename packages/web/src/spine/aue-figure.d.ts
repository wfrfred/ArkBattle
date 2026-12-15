/** Minimal declarations for the pinned AUE v0.1.4 source modules. */
declare module "@aue/spine" {
    export interface Animation {
        readonly name: string;
    }

    export interface Skeleton {
        readonly bones: readonly { readonly name: string }[];
        readonly animations: readonly Animation[];
    }

    export interface Pose {
        readonly bones: readonly { readonly worldX: number; readonly worldY: number }[];
    }

    export interface Order {
        readonly active: readonly boolean[];
    }

    export function animationTimes(
        skeleton: Skeleton,
    ): Record<string, { duration: number; hits: number[] }>;
    export function newPose(skeleton: Skeleton): Pose;
    export function setupPose(skeleton: Skeleton, pose: Pose): void;
    export function updateOrder(skeleton: Skeleton): Order;
    export function applyAnimation(
        pose: Pose,
        skeleton: Skeleton,
        animation: Animation,
        time: number,
        options: { loop: boolean; order: Order },
    ): void;
    export function updateWorld(pose: Pose, skeleton: Skeleton, order: Order): void;

    export function readAtlas(text: string): {
        readonly pages: readonly {
            readonly name: string;
            readonly width: number;
            readonly height: number;
        }[];
    };
}

declare module "@aue/figure" {
    import type { Skeleton } from "@aue/spine";
    import type { BufferGeometry, Mesh, ShaderMaterial, Texture } from "three";

    export const SKELETON_SCALE: number;

    export interface Model {
        readonly skeleton: Skeleton;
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

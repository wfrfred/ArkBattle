declare module "@stronghold/board3d/load" {
    interface SceneMaterial {
        kind: string;
        map?: string;
        normalMap?: string;
        glossMap?: string;
        emissionMap?: string;
    }

    interface SceneChunk {
        group: string;
        material: string;
        lightmap: number;
        position: Float32Array;
        normal: Int8Array;
        uv: Float32Array;
        uv1: Float32Array;
        color: Uint8Array;
        index: Uint16Array | Uint32Array;
    }

    interface ScenePack {
        doc: {
            layout: string;
            pieceGrid: Record<string, [number, number]>;
            materials: Record<string, SceneMaterial>;
            light?: object;
            lightRange?: number;
            lightEncoding?: string;
            env?: { range: number; mips: number };
        };
        chunks: SceneChunk[];
        images: {
            tex: Record<string, HTMLImageElement>;
            data: Record<string, HTMLImageElement>;
            lm: (HTMLImageElement | null)[];
            env: HTMLImageElement | null;
        };
    }

    export const PACK_IMAGES: Record<"waterN" | "caustics", [string, string]>;
    export function loadScenePack(
        assets: {
            local(): Promise<void>;
            localUrl(group: string, key: string): string | undefined;
            image(url: string): Promise<HTMLImageElement>;
        },
        stageId: string,
    ): Promise<ScenePack | null>;
    export function resetBoardPack(): void;
    export function sceneMaterialKey(chunk: SceneChunk, info: SceneMaterial): string;
    export function isSceneWater(info: SceneMaterial, name: string): boolean;
    export function mergeSceneChunks(chunks: SceneChunk[]): SceneChunk | null;
}

declare module "@stronghold/board3d/materials" {
    import type * as THREE from "three";
    import type { SceneMaterial, ScenePack } from "@stronghold/board3d/load";

    type Focus = { uFocusDim: THREE.IUniform<number> };
    type WaterTextures = { waterN: THREE.Texture; caustics: THREE.Texture };
    type Reflection = {
        env: THREE.CubeTexture | null;
        envRange: number | undefined;
        envMips: number | undefined;
    };

    export function focusUniforms(three: typeof THREE): Focus;
    export function makeTexture(
        three: typeof THREE,
        image: HTMLImageElement,
        options: { srgb: boolean; repeat: boolean; aniso: number },
    ): THREE.Texture;
    export function sceneEnvTexture(
        three: typeof THREE,
        image: HTMLImageElement,
        env: ScenePack["doc"]["env"],
    ): THREE.CubeTexture | null;
    export function sceneMaterial(
        three: typeof THREE,
        options: Reflection & {
            info: SceneMaterial;
            light: object | undefined;
            lightRange: number | undefined;
            lightEncoding: string | undefined;
            map: THREE.Texture | null;
            lightMap: THREE.Texture | null;
            normalMap: THREE.Texture | null;
            glossMap: THREE.Texture | null;
            emissionMap: THREE.Texture | null;
        },
        focus: Focus,
    ): THREE.ShaderMaterial;
    export function trapMaterial(
        three: typeof THREE,
        map: THREE.Texture,
        focus: Focus,
        info: { floats?: Record<string, number> } | null,
        lightDir: [number, number, number],
    ): THREE.ShaderMaterial;
    export function waterMaterial(
        three: typeof THREE,
        textures: WaterTextures,
        focus: Focus,
        info: SceneMaterial,
        reflection: Reflection,
    ): THREE.ShaderMaterial;
    export function sceneWaterDecalMaterial(
        three: typeof THREE,
        textures: WaterTextures,
        focus: Focus,
        info: SceneMaterial,
    ): THREE.ShaderMaterial;
}

declare module "@stronghold/board3d/obj" {
    interface ObjMesh {
        position: Float32Array;
        normal: Float32Array | null;
        uv: Float32Array | null;
        index: Uint16Array | Uint32Array;
    }
    export function parseObj(text: string): ObjMesh | null;
}

declare module "@stronghold/board3d/layout" {
    import type { ObjMesh } from "@stronghold/board3d/obj";
    export function objToBoard(obj: ObjMesh, scale: number): ObjMesh;
}

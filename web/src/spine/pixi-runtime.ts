import * as THREE from "three";
import { normalizeSpineScale, type SpineResource } from "./resources.js";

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
    render(): void;
    dispose(): void;
}

type RuntimeUrls = { readonly pixi: string; readonly spine: string };

// The runtime is supplied by the client, not bundled. These are the small
// subset of the Pixi 7 / pixi-spine 4 interfaces this adapter actually uses.
interface PixiBaseTexture {
    destroy(): void;
}

interface PixiAtlas {
    readonly pages: readonly unknown[];
    readonly regions: readonly { readonly texture: { destroy(destroyBase: boolean): void } }[];
}

interface PixiAssetRequest {
    readonly src: string;
    readonly data: { readonly spineAtlas: PixiAtlas };
}

interface PixiParser {
    testParse?(
        asset: unknown,
        options: PixiAssetRequest,
        loader: PixiLoader,
    ): boolean | Promise<boolean>;
    parse?(asset: unknown, options: PixiAssetRequest, loader: PixiLoader): unknown;
}

interface PixiLoader {
    readonly parsers: readonly PixiParser[];
}

interface Bounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

interface PixiSkeletonData {
    readonly version: string;
    readonly animations: readonly { readonly name: string; readonly duration: number }[];
}

interface PixiSpine {
    autoUpdate: boolean;
    visible: boolean;
    readonly state: {
        setAnimation(
            track: number,
            name: string,
            loop: boolean,
        ): { timeScale: number; trackTime: number };
    };
    readonly position: { set(x: number, y: number): void };
    readonly scale: { set(scale: number): void };
    update(deltaSeconds: number): void;
    getLocalBounds(): Bounds;
    destroy(options: { children: boolean; texture: boolean; baseTexture: boolean }): void;
}

interface PixiContainer {
    addChild(actor: PixiSpine): void;
    removeChild(actor: PixiSpine): void;
    destroy(): void;
}

interface PixiRenderer {
    render(container: PixiContainer, options: { clear: boolean }): void;
    destroy(removeView: boolean): void;
}

interface PixiNamespace {
    readonly Container: new () => PixiContainer;
    readonly Renderer: new (options: {
        view: HTMLCanvasElement;
        width: number;
        height: number;
        resolution: number;
        backgroundAlpha: number;
        preserveDrawingBuffer: boolean;
        antialias: boolean;
    }) => PixiRenderer;
    readonly BaseTexture: new (
        image: HTMLImageElement,
        options: { alphaMode: number },
    ) => PixiBaseTexture;
    readonly ALPHA_MODES: { readonly PMA: number; readonly UNPACK: number };
    readonly Assets: { readonly loader: PixiLoader };
    readonly spine: {
        readonly Spine: new (data: PixiSkeletonData) => PixiSpine;
        readonly TextureAtlas: new (
            text: string,
            load: (page: string, done: (texture: PixiBaseTexture | null) => void) => void,
            complete: (atlas: PixiAtlas | null) => void,
        ) => PixiAtlas;
    };
}

function record(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function pixiGlobal(): Record<string, unknown> | undefined {
    return record((globalThis as { PIXI?: unknown }).PIXI);
}

function compatibleCore(pixi: Record<string, unknown>): boolean {
    return (
        typeof pixi.VERSION === "string" &&
        pixi.VERSION.startsWith("7.") &&
        typeof pixi.Container === "function" &&
        typeof pixi.Renderer === "function" &&
        typeof pixi.BaseTexture === "function" &&
        Array.isArray(record(record(pixi.Assets)?.loader)?.parsers) &&
        typeof record(pixi.ALPHA_MODES)?.PMA === "number" &&
        typeof record(pixi.ALPHA_MODES)?.UNPACK === "number"
    );
}

function compatibleSpine(pixi: Record<string, unknown>): boolean {
    const spine = record(pixi.spine);
    return typeof spine?.Spine === "function" && typeof spine.TextureAtlas === "function";
}

function loadScript(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.async = false;
        const failed = () => {
            script.remove();
            clearTimeout(timeout);
            reject(new Error(`Could not load Spine runtime script: ${url}`));
        };
        const timeout = setTimeout(failed, 20_000);
        script.onload = () => {
            clearTimeout(timeout);
            resolve();
        };
        script.onerror = failed;
        document.head.append(script);
    });
}

let loadingNamespace: Promise<PixiNamespace> | undefined;

function loadNamespace(urls: RuntimeUrls): Promise<PixiNamespace> {
    if (loadingNamespace !== undefined) {
        return loadingNamespace;
    }
    const loading = (async () => {
        if (pixiGlobal() === undefined) {
            await loadScript(urls.pixi);
        }
        let pixi = pixiGlobal();
        if (pixi === undefined || !compatibleCore(pixi)) {
            throw new Error("A compatible Pixi 7 runtime is required");
        }
        // Do not overwrite an existing Pixi namespace from another consumer.
        if (pixi.spine === undefined) {
            await loadScript(urls.spine);
        }
        pixi = pixiGlobal();
        if (pixi === undefined || !compatibleCore(pixi) || !compatibleSpine(pixi)) {
            throw new Error("A compatible pixi-spine runtime is required");
        }
        return pixi as unknown as PixiNamespace;
    })();
    loadingNamespace = loading;
    void loading.catch(() => {
        if (loadingNamespace === loading) {
            loadingNamespace = undefined;
        }
    });
    return loading;
}

export async function loadPixiSpineRuntime(urls: RuntimeUrls): Promise<SpineRuntime> {
    return new AtlasRuntime(await loadNamespace(urls));
}

function isSpine38(version: unknown): version is string {
    return typeof version === "string" && /^3\.8(?:\.|$)/.test(version) && version !== "3.8.75";
}

// Spine 3.8 binary begins with two varint-length UTF-8 strings (hash, version).
// Validate before dispatching to the universal runtime (which otherwise also
// accepts 4.x). Never interpret a different-format byte stream as 3.8.
function binaryVersion(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let cursor = 0;
    const readString = () => {
        let length = 0;
        for (let shift = 0; shift < 35; shift += 7) {
            const byte = bytes[cursor++];
            if (byte === undefined) {
                throw new Error("Truncated Spine skeleton header");
            }
            length += (byte & 127) * 2 ** shift;
            if (byte < 128) {
                const count = Math.max(0, length - 1);
                if (cursor + count > bytes.length) {
                    throw new Error("Truncated Spine skeleton header");
                }
                const value = new TextDecoder().decode(bytes.subarray(cursor, cursor + count));
                cursor += count;
                return value;
            }
        }
        throw new Error("Invalid Spine skeleton header");
    };
    readString();
    return readString();
}

async function fetchResource(url: string, signal: AbortSignal): Promise<Response> {
    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Could not load Spine resource: ${url}`);
    }
    return response;
}

async function skeletonPayload(url: string, signal: AbortSignal): Promise<unknown> {
    const response = await fetchResource(url, signal);
    const name = new URL(url, document.baseURI).pathname.toLowerCase();
    if (name.endsWith(".json")) {
        const value: unknown = await response.json();
        if (!isSpine38(record(record(value)?.skeleton)?.spine)) {
            throw new Error("Only Spine 3.8 skeletons are supported");
        }
        return value;
    }
    if (!name.endsWith(".skel")) {
        throw new Error("Unsupported Spine skeleton file");
    }
    const value = await response.arrayBuffer();
    if (!isSpine38(binaryVersion(value))) {
        throw new Error("Only Spine 3.8 skeletons are supported");
    }
    return value;
}

async function pageTexture(
    pixi: PixiNamespace,
    url: string,
    pma: boolean,
    signal: AbortSignal,
): Promise<PixiBaseTexture> {
    const blob = await (await fetchResource(url, signal)).blob();
    signal.throwIfAborted();
    const objectUrl = URL.createObjectURL(blob);
    try {
        const image = new Image();
        image.src = objectUrl;
        await image.decode();
        signal.throwIfAborted();
        return new pixi.BaseTexture(image, {
            alphaMode: pma ? pixi.ALPHA_MODES.PMA : pixi.ALPHA_MODES.UNPACK,
        });
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

function loadAtlas(
    pixi: PixiNamespace,
    resource: SpineResource,
    text: string,
    pages: ReadonlyMap<string, PixiBaseTexture>,
): Promise<PixiAtlas> {
    return new Promise((resolve, reject) => {
        new pixi.spine.TextureAtlas(
            text,
            (page, done) => {
                const url = new URL(page, new URL(resource.atlas, document.baseURI)).href;
                // A manifest supplies every page. Do not fetch other atlas paths.
                done(pages.get(url) ?? null);
            },
            (atlas) => {
                if (atlas === null) {
                    reject(new Error(`Missing page in Spine atlas: ${resource.atlas}`));
                } else {
                    resolve(atlas);
                }
            },
        );
    });
}

function skeletonData(value: unknown): PixiSkeletonData | undefined {
    const data = record(record(value)?.spineData);
    if (!isSpine38(data?.version) || !Array.isArray(data.animations)) {
        return undefined;
    }
    return data as unknown as PixiSkeletonData;
}

async function parseSkeleton(
    pixi: PixiNamespace,
    url: string,
    payload: unknown,
    atlas: PixiAtlas,
): Promise<PixiSkeletonData> {
    // Use the installed Spine extension's parser with our own loaded atlas.
    // Calling Assets.load would put skeletons and textures in Pixi's global
    // cache, where their ownership could conflict with another consumer.
    const loader = pixi.Assets.loader;
    const request = { src: url, data: { spineAtlas: atlas } };
    for (const parser of loader.parsers) {
        if (
            parser.parse !== undefined &&
            parser.testParse !== undefined &&
            (await parser.testParse(payload, request, loader))
        ) {
            const data = skeletonData(await parser.parse(payload, request, loader));
            if (data !== undefined) {
                return data;
            }
        }
    }
    throw new Error(`The installed runtime cannot parse Spine skeleton: ${url}`);
}

interface ModelAsset {
    readonly data: PixiSkeletonData;
    dispose(): void;
}

async function loadModel(
    pixi: PixiNamespace,
    resource: SpineResource,
    signal: AbortSignal,
): Promise<ModelAsset> {
    const [payload, atlasText] = await Promise.all([
        skeletonPayload(resource.skeleton, signal),
        fetchResource(resource.atlas, signal).then((response) => response.text()),
    ]);
    const pages = new Map<string, PixiBaseTexture>();
    let atlas: PixiAtlas | undefined;
    const dispose = () => {
        for (const region of atlas?.regions ?? []) {
            region.texture.destroy(false);
        }
        for (const texture of pages.values()) {
            texture.destroy();
        }
        pages.clear();
        atlas = undefined;
    };
    try {
        // Wait for every texture even if one fails, so partial loads can be
        // disposed deterministically rather than leaking late completions.
        const loaded = await Promise.allSettled(
            [
                ...new Set(
                    resource.textures.map(
                        (url) => new URL(url, new URL(resource.atlas, document.baseURI)).href,
                    ),
                ),
            ].map(async (absolute) => {
                const texture = await pageTexture(
                    pixi,
                    absolute,
                    resource.premultipliedAlpha,
                    signal,
                );
                pages.set(absolute, texture);
            }),
        );
        for (const result of loaded) {
            if (result.status === "rejected") {
                throw result.reason;
            }
        }
        signal.throwIfAborted();
        atlas = await loadAtlas(pixi, resource, atlasText, pages);
        const data = await parseSkeleton(pixi, resource.skeleton, payload, atlas);
        signal.throwIfAborted();
        return { data, dispose };
    } catch (error) {
        dispose();
        throw error;
    }
}

const ATLAS_SIZE = 2048;
const CELL_SIZE = 256;
const COLUMNS = ATLAS_SIZE / CELL_SIZE;
const CAPACITY = COLUMNS * COLUMNS;
const PADDING = 2;
// Preserve the supplied models' relative authored dimensions rather than
// stretching every operator, enemy and device to the same idle height.
const SPINE_UNIT_SCALE = 1 / 320;

/** Project the artwork at foot depth, but test occlusion on the upright plane at the feet. */
function projectGroundedBillboard(material: THREE.MeshBasicMaterial): void {
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
            "#include <project_vertex>",
            /* glsl */ `
            // The camera-facing image has a constant perspective W: preserve the artwork's
            // proportions and its foot anchor on every board row. Unit shell transforms
            // are translations, with a possible X mirror on this mesh.
            vec3 anchor = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec3 image = anchor + vec3(transformed.x * modelMatrix[0].x, transformed.y, 0.0);
            vec4 mvPosition = vec4(image, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            // For perspective depth, intersect the same image ray with world Z = foot Z.
            // This upright plane cannot lean through the tile behind the unit. Replace
            // only NDC depth: changing W would distort the atlas UV interpolation.
            vec3 planeNormal = mat3(viewMatrix) * vec3(0.0, 0.0, 1.0);
            float denom = dot(planeNormal, image);
            if (abs(denom) > 0.000001) {
                float t = dot(planeNormal, anchor) / denom;
                vec4 depthPosition = vec4(image * t, 1.0);
                vec4 depthClip = projectionMatrix * depthPosition;
                if (t > 0.0 && depthClip.w > 0.000001) {
                    gl_Position.z = depthClip.z / depthClip.w * gl_Position.w;
                    mvPosition = depthPosition;
                }
            }
            `,
        );
    };
}

interface AssetEntry {
    references: number;
    readonly abort: AbortController;
    promise: Promise<ModelAsset>;
    model?: ModelAsset;
}

function assetKey(resource: SpineResource): string {
    return JSON.stringify([
        resource.skeleton,
        resource.atlas,
        resource.textures,
        resource.premultipliedAlpha,
    ]);
}

function finiteBounds(bounds: Bounds): boolean {
    return (
        Number.isFinite(bounds.x) &&
        Number.isFinite(bounds.y) &&
        Number.isFinite(bounds.width) &&
        Number.isFinite(bounds.height) &&
        bounds.width > 0 &&
        bounds.height > 0
    );
}

class AtlasActor implements SpineActor {
    readonly object = new THREE.Group();
    readonly headHeight: number;
    readonly spine: PixiSpine;
    private readonly durations = new Map<string, number>();
    private readonly geometry = new THREE.BufferGeometry();
    private readonly positions = new THREE.BufferAttribute(new Float32Array(12), 3);
    private readonly uvs = new THREE.BufferAttribute(new Float32Array(8), 2);
    private readonly material: THREE.MeshBasicMaterial;
    private readonly mesh: THREE.Mesh;
    private readonly scaleX: number;
    private readonly scaleY: number;
    private visible = true;
    private disposed = false;

    constructor(
        private readonly owner: AtlasRuntime,
        readonly cell: number,
        resource: SpineResource,
        data: PixiSkeletonData,
        private readonly release: () => void,
    ) {
        this.scaleX = SPINE_UNIT_SCALE * (normalizeSpineScale(resource.modelScale, "base") ?? 1);
        this.scaleY = this.scaleX * (normalizeSpineScale(resource.modelScaleY, "vertical") ?? 1);
        this.spine = new owner.pixi.spine.Spine(data);
        try {
            this.spine.autoUpdate = false;
            for (const animation of data.animations) {
                if (typeof animation.name === "string" && Number.isFinite(animation.duration)) {
                    this.durations.set(animation.name, animation.duration);
                }
            }
            const idle = resource.animations.idle;
            const name =
                typeof idle === "string" ? idle : (idle?.idle ?? idle?.loop ?? idle?.begin);
            if (name !== undefined && this.durations.has(name)) {
                this.spine.state.setAnimation(0, name, true);
            }
            this.spine.update(0);
            const bounds = this.spine.getLocalBounds();
            const idleTop = finiteBounds(bounds)
                ? -bounds.y
                : resource.bounds === undefined
                  ? 380
                  : resource.bounds.y + resource.bounds.height;
            this.headHeight = Math.max(0, idleTop) * this.scaleY;

            this.geometry.setAttribute("position", this.positions);
            this.geometry.setAttribute("uv", this.uvs);
            this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
            this.material = new THREE.MeshBasicMaterial({
                map: owner.texture,
                transparent: true,
                depthWrite: false,
                alphaTest: 0.01,
                side: THREE.DoubleSide,
                toneMapped: false,
            });
            projectGroundedBillboard(this.material);
            this.mesh = new THREE.Mesh(this.geometry, this.material);
            this.mesh.frustumCulled = false;
            this.mesh.visible = false;
            this.object.add(this.mesh);
        } catch (error) {
            this.spine.destroy({ children: true, texture: false, baseTexture: false });
            this.geometry.dispose();
            throw error;
        }
    }

    animationDuration(name: string): number | undefined {
        return this.durations.get(name);
    }

    play(name: string, loop: boolean, timeScale = 1, startAtSeconds = 0): boolean {
        if (this.disposed || !this.durations.has(name)) {
            return false;
        }
        const track = this.spine.state.setAnimation(0, name, loop);
        track.timeScale = Number.isFinite(timeScale) ? Math.max(0, timeScale) : 1;
        track.trackTime = Number.isFinite(startAtSeconds) ? Math.max(0, startAtSeconds) : 0;
        this.spine.update(0);
        this.owner.invalidate();
        return true;
    }

    advance(deltaSeconds: number): void {
        if (!this.disposed && Number.isFinite(deltaSeconds) && deltaSeconds > 0) {
            this.spine.update(deltaSeconds);
            if (this.visible) {
                this.owner.invalidate();
            }
        }
    }

    setFacing(mirror: boolean): void {
        if (!this.disposed) {
            this.mesh.scale.x = mirror ? -1 : 1;
        }
    }

    setVisible(visible: boolean): void {
        if (!this.disposed && this.visible !== visible) {
            this.visible = visible;
            this.object.visible = visible;
            this.spine.visible = visible;
            this.owner.invalidate();
        }
    }

    setOpacity(opacity: number): void {
        if (!this.disposed) {
            this.material.opacity = Number.isFinite(opacity)
                ? THREE.MathUtils.clamp(opacity, 0, 1)
                : 1;
        }
    }

    prepareFrame(): void {
        if (!this.visible || this.disposed) {
            this.mesh.visible = false;
            this.spine.visible = false;
            return;
        }
        this.spine.visible = true;
        const box = this.spine.getLocalBounds();
        if (!finiteBounds(box)) {
            this.mesh.visible = false;
            this.spine.visible = false;
            return;
        }
        // Fit the current pose into a cell. Wide effects reduce pixel density,
        // not world scale. The mesh remains anchored to skeleton (0,0), so
        // changing pose extents cannot move the model's feet.
        const size = CELL_SIZE - PADDING * 2;
        const pixelScale = size / Math.max(box.width, box.height);
        const x = (this.cell % COLUMNS) * CELL_SIZE + PADDING;
        const y = Math.floor(this.cell / COLUMNS) * CELL_SIZE + PADDING;
        this.spine.scale.set(pixelScale);
        this.spine.position.set(x - box.x * pixelScale, y - box.y * pixelScale);

        const left = box.x * this.scaleX;
        const right = (box.x + box.width) * this.scaleX;
        const top = -box.y * this.scaleY;
        const bottom = -(box.y + box.height) * this.scaleY;
        this.positions.setXYZ(0, left, top, 0);
        this.positions.setXYZ(1, right, top, 0);
        this.positions.setXYZ(2, right, bottom, 0);
        this.positions.setXYZ(3, left, bottom, 0);
        this.positions.needsUpdate = true;
        // Three sorts transparent objects by the transformed bounding-sphere
        // center. Use a valid foot-centered bound so a wide attack pose cannot
        // suddenly reorder this actor relative to neighboring actors.
        this.geometry.boundingSphere ??= new THREE.Sphere();
        this.geometry.boundingSphere.radius = Math.hypot(
            Math.max(Math.abs(left), Math.abs(right)),
            Math.max(Math.abs(top), Math.abs(bottom)),
        );

        const u0 = x / ATLAS_SIZE;
        const u1 = (x + box.width * pixelScale) / ATLAS_SIZE;
        const v0 = y / ATLAS_SIZE;
        const v1 = (y + box.height * pixelScale) / ATLAS_SIZE;
        this.uvs.setXY(0, u0, v0);
        this.uvs.setXY(1, u1, v0);
        this.uvs.setXY(2, u1, v1);
        this.uvs.setXY(3, u0, v1);
        this.uvs.needsUpdate = true;
        this.mesh.visible = true;
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        try {
            this.owner.detach(this);
            this.object.removeFromParent();
            this.geometry.dispose();
            this.material.dispose();
            this.object.remove(this.mesh);
            this.spine.destroy({ children: true, texture: false, baseTexture: false });
        } finally {
            this.release();
        }
    }
}

class AtlasRuntime implements SpineRuntime {
    readonly texture: THREE.CanvasTexture;
    private readonly renderer: PixiRenderer;
    private readonly container: PixiContainer;
    private readonly actors = new Set<AtlasActor>();
    private readonly cells = new Set<number>();
    private readonly assets = new Map<string, AssetEntry>();
    private dirty = false;
    private disposed = false;

    constructor(readonly pixi: PixiNamespace) {
        const canvas = document.createElement("canvas");
        this.renderer = new pixi.Renderer({
            view: canvas,
            width: ATLAS_SIZE,
            height: ATLAS_SIZE,
            resolution: 1,
            backgroundAlpha: 0,
            preserveDrawingBuffer: true,
            antialias: false,
        });
        this.container = new pixi.Container();
        this.texture = new THREE.CanvasTexture(canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.flipY = false;
        this.texture.generateMipmaps = false;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;
    }

    private acquire(resource: SpineResource): {
        readonly promise: Promise<ModelAsset>;
        release: () => void;
    } {
        const key = assetKey(resource);
        let entry = this.assets.get(key);
        if (entry === undefined) {
            const abort = new AbortController();
            const created: AssetEntry = {
                references: 0,
                abort,
                promise: loadModel(this.pixi, resource, abort.signal),
            };
            created.promise = created.promise.then((model) => {
                if (this.disposed || created.references === 0) {
                    model.dispose();
                    throw new Error("Spine resource no longer needed");
                }
                created.model = model;
                return model;
            });
            entry = created;
            this.assets.set(key, entry);
        }
        const current = entry;
        current.references += 1;
        let released = false;
        return {
            promise: current.promise,
            release: () => {
                if (released) {
                    return;
                }
                released = true;
                if (--current.references === 0) {
                    if (this.assets.get(key) === current) {
                        this.assets.delete(key);
                    }
                    current.abort.abort();
                    current.model?.dispose();
                    delete current.model;
                }
            },
        };
    }

    private requireActive(): void {
        if (this.disposed) {
            throw new Error("Spine runtime is disposed");
        }
    }

    async create(resource: SpineResource): Promise<SpineActor> {
        this.requireActive();
        let cell = 0;
        while (this.cells.has(cell)) {
            cell += 1;
        }
        if (cell >= CAPACITY) {
            throw new Error("Spine atlas is full");
        }
        this.cells.add(cell);
        const lease = this.acquire(resource);
        try {
            const model = await lease.promise;
            this.requireActive();
            const actor = new AtlasActor(this, cell, resource, model.data, lease.release);
            this.actors.add(actor);
            try {
                this.container.addChild(actor.spine);
            } catch (error) {
                actor.dispose();
                throw error;
            }
            this.invalidate();
            return actor;
        } catch (error) {
            lease.release();
            this.cells.delete(cell);
            throw error;
        }
    }

    invalidate(): void {
        this.dirty = true;
    }

    detach(actor: AtlasActor): void {
        this.actors.delete(actor);
        this.cells.delete(actor.cell);
        this.container.removeChild(actor.spine);
        this.invalidate();
    }

    render(): void {
        if (!this.disposed && this.dirty) {
            for (const actor of this.actors) {
                actor.prepareFrame();
            }
            this.renderer.render(this.container, { clear: true });
            this.texture.needsUpdate = true;
            this.dirty = false;
        }
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        for (const actor of [...this.actors]) {
            actor.dispose();
        }
        for (const entry of this.assets.values()) {
            entry.abort.abort();
            entry.model?.dispose();
            delete entry.model;
        }
        this.assets.clear();
        this.cells.clear();
        this.texture.dispose();
        this.container.destroy();
        this.renderer.destroy(true);
    }
}

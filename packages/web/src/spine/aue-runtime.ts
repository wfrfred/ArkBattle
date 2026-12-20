import * as THREE from "three";
import {
    animationTimes,
    applyAnimation,
    newPose,
    readAtlas,
    setupPose,
    updateOrder,
    updateWorld,
    type Animation,
    type Order,
    type Pose,
    type Skeleton,
} from "@aue/spine";
import { createFigure, SKELETON_SCALE, spineModel, type Figure, type Model } from "@aue/figure";
import { normalizeSpineScale, type SpineResource } from "./resources.js";
import type { SpineActor, SpineRuntime } from "./runtime.js";

interface ModelAsset {
    readonly model: Model;
    dispose(): void;
}

interface AssetLease {
    readonly promise: Promise<ModelAsset>;
    release(): void;
}

interface AssetEntry {
    readonly abort: AbortController;
    references: number;
    asset: ModelAsset | null;
    promise: Promise<ModelAsset>;
}

function assetKey(resource: SpineResource): string {
    return JSON.stringify([
        resource.skeleton,
        resource.atlas,
        resource.textures,
        resource.premultipliedAlpha,
    ]);
}

async function fetchResource(url: string, signal: AbortSignal): Promise<Response> {
    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Could not load Spine resource: ${url}`);
    }
    return response;
}

/** Read only atlas pages that are explicitly present in the resource manifest. */
async function loadModel(resource: SpineResource, signal: AbortSignal): Promise<ModelAsset> {
    const [bytes, atlasText] = await Promise.all([
        fetchResource(resource.skeleton, signal).then((response) => response.arrayBuffer()),
        fetchResource(resource.atlas, signal).then((response) => response.text()),
    ]);
    signal.throwIfAborted();

    const atlasUrl = new URL(
        resource.atlas,
        typeof document === "undefined" ? undefined : document.baseURI,
    );
    const allowed = new Set(resource.textures.map((url) => new URL(url, atlasUrl).href));
    const atlas = readAtlas(atlasText);
    const pageUrls = new Map<string, string>();
    for (const page of atlas.pages) {
        const url = new URL(page.name, atlasUrl).href;
        if (!allowed.has(url)) {
            throw new Error(`Unlisted Spine atlas page: ${page.name}`);
        }
        if (
            !Number.isFinite(page.width) ||
            !Number.isFinite(page.height) ||
            page.width <= 0 ||
            page.height <= 0
        ) {
            throw new Error(`Invalid Spine atlas page size: ${page.name}`);
        }
        pageUrls.set(page.name, url);
    }
    if (pageUrls.size === 0) {
        throw new Error("Spine atlas has no pages");
    }

    const textures = new Map<string, THREE.Texture>();
    const bitmaps: ImageBitmap[] = [];
    const dispose = () => {
        for (const texture of textures.values()) {
            texture.dispose();
        }
        for (const bitmap of bitmaps) {
            bitmap.close();
        }
        textures.clear();
        bitmaps.length = 0;
    };

    try {
        for (const [name, url] of pageUrls) {
            const blob = await fetchResource(url, signal).then((response) => response.blob());
            // Preserve the stored pixels, including RGB in a premultiplied atlas.
            const bitmap = await createImageBitmap(blob, {
                imageOrientation: "none",
                premultiplyAlpha: "none",
                colorSpaceConversion: "none",
            });
            bitmaps.push(bitmap);
            signal.throwIfAborted();
            textures.set(name, new THREE.Texture(bitmap));
        }
        const model = spineModel(
            new Uint8Array(bytes),
            atlasText,
            textures,
            resource.premultipliedAlpha,
        );
        return { model, dispose };
    } catch (error) {
        dispose();
        throw error;
    }
}

/** A valid foot-centred sort bound, independent of the current attack pose. */
function updateBounds(geometry: THREE.BufferGeometry): number | undefined {
    const position = geometry.getAttribute("position");
    let radius = 0;
    let top = -Infinity;
    for (let i = 0; i < position.count; i += 1) {
        const x = position.getX(i);
        const y = position.getY(i);
        const z = position.getZ(i);
        const length = Math.hypot(x, y, z);
        if (!Number.isFinite(length)) {
            throw new Error("Invalid Spine pose geometry");
        }
        radius = Math.max(radius, length);
        top = Math.max(top, y);
    }
    geometry.boundingSphere ??= new THREE.Sphere();
    geometry.boundingSphere.radius = radius;
    return Number.isFinite(top) ? Math.max(0, top) : undefined;
}

/**
 * AUE's shader's light/dark colors are shared by all slots of a draw batch.
 * Fade the final source contribution, rather than rewriting skeleton slot colors.
 */
function opacityUniform(material: THREE.ShaderMaterial): THREE.IUniform<number> {
    const uniform = { value: 1 };
    material.uniforms.arkbattleOpacity = uniform;
    // Straight-alpha blend modes already multiply by alpha. Premultiplied,
    // multiply and screen modes also need the RGB source contribution faded.
    const rgb =
        material.blendSrc === THREE.SrcAlphaFactor ? "" : "gl_FragColor.rgb *= arkbattleOpacity;";
    const end = material.fragmentShader.lastIndexOf("}");
    material.fragmentShader =
        "uniform float arkbattleOpacity;\n" +
        material.fragmentShader.slice(0, end) +
        `\n  gl_FragColor.a *= arkbattleOpacity;\n  ${rgb}\n}`;
    material.needsUpdate = true;
    return uniform;
}

interface BoneSample {
    readonly pose: Pose;
    clip: string;
    time: number;
    loop: boolean;
}

class AueActor implements SpineActor {
    readonly object = new THREE.Group();
    readonly headHeight: number;
    private readonly figure: Figure;
    private readonly skeleton: Skeleton;
    private readonly animations: ReadonlyMap<string, Animation>;
    private readonly boneScale: THREE.Vector2;
    private order?: Order;
    private times?: ReturnType<typeof animationTimes>;
    private readonly samples: Partial<Record<"current" | "strike", BoneSample>> = {};
    private readonly uniforms = new Map<THREE.ShaderMaterial, THREE.IUniform<number>>();
    private readonly rotation = new THREE.Quaternion();
    private clip = "";
    private loop = true;
    private clock = 0;
    private timeScale = 1;
    private mirror = false;
    private opacity = 1;
    private dirty = true;
    private disposed = false;

    constructor(
        model: Model,
        resource: SpineResource,
        private readonly release: () => void,
    ) {
        const scaleX = normalizeSpineScale(resource.modelScale, "base") ?? 1;
        const scaleY = scaleX * (normalizeSpineScale(resource.modelScaleY, "vertical") ?? 1);
        this.figure = createFigure({ ...model, scale: [scaleX, scaleY] });
        this.skeleton = model.skeleton;
        this.animations = new Map(
            this.skeleton.animations.map((animation) => [animation.name, animation]),
        );
        this.boneScale = new THREE.Vector2(scaleX, scaleY).multiplyScalar(SKELETON_SCALE);

        try {
            const idle = resource.animations.idle;
            const name =
                typeof idle === "string" ? idle : (idle?.idle ?? idle?.loop ?? idle?.begin);
            if (name !== undefined && this.animations.has(name)) {
                this.clip = name;
            }
            const top = this.updatePose();
            const fallback =
                resource.bounds === undefined ? 380 : resource.bounds.y + resource.bounds.height;
            this.headHeight = top ?? Math.max(0, fallback * SKELETON_SCALE * scaleY);
            this.object.add(this.figure.object);
        } catch (error) {
            this.figure.dispose();
            throw error;
        }
    }

    bonePosition(name: string, pose: "current" | "strike"): THREE.Vector3 | null {
        if (this.disposed) {
            return null;
        }
        const index = this.skeleton.bones.findIndex((bone) => bone.name === name);
        if (index < 0) {
            return null;
        }
        const order = (this.order ??= updateOrder(this.skeleton));
        if (!order.active[index]) {
            return null;
        }

        let time = this.clock;
        const loop = pose === "current" && this.loop;
        if (pose === "strike") {
            // Figure.hit also returns zero for a missing event. A hit at zero is valid.
            this.times ??= animationTimes(this.skeleton);
            const timing = this.times[this.clip];
            time = timing === undefined ? 0 : (timing.hits[0] ?? timing.duration / 2);
        }

        let sample = this.samples[pose];
        if (sample?.clip !== this.clip || sample.time !== time || sample.loop !== loop) {
            const bones = sample?.pose ?? newPose(this.skeleton);
            if (sample !== undefined) {
                setupPose(this.skeleton, bones);
            }
            const animation = this.animations.get(this.clip);
            if (animation !== undefined) {
                applyAnimation(bones, this.skeleton, animation, time, { loop, order });
            }
            updateWorld(bones, this.skeleton, order);
            sample = { pose: bones, clip: this.clip, time, loop };
            this.samples[pose] = sample;
        }

        const bone = sample.pose.bones[index];
        if (bone === undefined) {
            return null;
        }
        return this.figure.object.localToWorld(
            new THREE.Vector3(
                bone.worldX * this.boneScale.x * (this.mirror ? -1 : 1),
                bone.worldY * this.boneScale.y,
                0,
            ),
        );
    }

    animationDuration(name: string): number | undefined {
        return this.animations.has(name) ? this.figure.duration(name) : undefined;
    }

    animationHits(name: string): readonly number[] {
        this.times ??= animationTimes(this.skeleton);
        return this.times[name]?.hits ?? [];
    }

    play(name: string, loop: boolean, timeScale = 1, startAtSeconds = 0): boolean {
        if (this.disposed || !this.animations.has(name)) {
            return false;
        }
        this.clip = name;
        this.loop = loop;
        this.timeScale = Number.isFinite(timeScale) ? Math.max(0, timeScale) : 1;
        this.clock = Number.isFinite(startAtSeconds) ? Math.max(0, startAtSeconds) : 0;
        this.dirty = true;
        return true;
    }

    advance(seconds: number): void {
        if (!this.disposed && seconds > 0 && Number.isFinite(seconds) && this.timeScale > 0) {
            this.clock += seconds * this.timeScale;
            this.dirty = true;
        }
    }

    setFacing(mirror: boolean): void {
        if (this.mirror !== mirror && !this.disposed) {
            this.mirror = mirror;
            this.dirty = true;
        }
    }

    setVisible(visible: boolean): void {
        if (!this.disposed) {
            this.object.visible = visible;
        }
    }

    setOpacity(opacity: number): void {
        if (!this.disposed) {
            this.opacity = Number.isFinite(opacity) ? THREE.MathUtils.clamp(opacity, 0, 1) : 1;
            for (const uniform of this.uniforms.values()) {
                uniform.value = this.opacity;
            }
        }
    }

    private updatePose(): number | undefined {
        this.figure.show(this.clip, this.clock, this.loop, this.mirror);
        for (const material of this.figure.object.material) {
            let uniform = this.uniforms.get(material);
            if (uniform === undefined) {
                uniform = opacityUniform(material);
                this.uniforms.set(material, uniform);
            }
            uniform.value = this.opacity;
        }
        this.dirty = false;
        return updateBounds(this.figure.object.geometry);
    }

    prepareFrame(cameraRotation?: THREE.Quaternion): void {
        if (this.disposed || !this.object.visible) {
            return;
        }
        if (cameraRotation !== undefined) {
            // The figure is a screen-facing plane; its depth shader still uses the
            // upright pole at the feet. Respect a caller-owned parent transform.
            this.object.getWorldQuaternion(this.rotation).invert().multiply(cameraRotation);
            this.figure.object.quaternion.copy(this.rotation);
        }
        if (this.dirty) {
            this.updatePose();
        }
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        this.object.removeFromParent();
        this.object.remove(this.figure.object);
        try {
            this.figure.dispose();
            this.uniforms.clear();
        } finally {
            this.release();
        }
    }
}

class AueRuntime implements SpineRuntime {
    private readonly actors = new Set<AueActor>();
    private readonly assets = new Map<string, AssetEntry>();
    private readonly preloaded = new Map<string, AssetLease>();
    private batch = 0;
    private readonly cameraRotation = new THREE.Quaternion();
    private disposed = false;

    private requireActive(): void {
        if (this.disposed) {
            throw new Error("Spine runtime is disposed");
        }
    }

    private acquire(resource: SpineResource): AssetLease {
        const key = assetKey(resource);
        let entry = this.assets.get(key);
        if (entry === undefined) {
            const abort = new AbortController();
            const created: AssetEntry = {
                abort,
                references: 0,
                asset: null,
                promise: loadModel(resource, abort.signal),
            };
            created.promise = created.promise.then((asset) => {
                if (this.disposed || created.references === 0) {
                    asset.dispose();
                    throw new Error("Spine resource no longer needed");
                }
                created.asset = asset;
                return asset;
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
                    current.asset?.dispose();
                    current.asset = null;
                }
            },
        };
    }

    async preload(resources: readonly SpineResource[]): Promise<void> {
        const batch = ++this.batch;
        const wanted = new Map(resources.map((resource) => [assetKey(resource), resource]));
        for (const [key, lease] of this.preloaded) {
            if (!wanted.has(key)) {
                this.preloaded.delete(key);
                lease.release();
            }
        }

        // Retained downloads share the concurrency limit with new models.
        const queue = new Set([...this.preloaded.keys(), ...wanted.keys()]).values();
        const warm = async () => {
            for (const key of queue) {
                if (this.disposed || batch !== this.batch) {
                    return;
                }
                const lease = this.preloaded.get(key) ?? this.acquire(wanted.get(key)!);
                this.preloaded.set(key, lease);
                try {
                    await lease.promise;
                } catch {
                    if (this.preloaded.get(key) === lease) {
                        this.preloaded.delete(key);
                        lease.release();
                    }
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(4, wanted.size) }, warm));
    }

    async create(resource: SpineResource): Promise<SpineActor> {
        this.requireActive();
        const lease = this.acquire(resource);
        try {
            const asset = await lease.promise;
            this.requireActive();
            const actor: AueActor = new AueActor(asset.model, resource, () => {
                this.actors.delete(actor);
                lease.release();
            });
            this.actors.add(actor);
            return actor;
        } catch (error) {
            lease.release();
            throw error;
        }
    }

    render(camera?: THREE.Camera): void {
        if (this.disposed) {
            return;
        }
        const rotation = camera?.getWorldQuaternion(this.cameraRotation);
        for (const actor of this.actors) {
            actor.prepareFrame(rotation);
        }
    }

    dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        for (const actor of this.actors) {
            actor.dispose();
        }
        for (const lease of this.preloaded.values()) {
            lease.release();
        }
        this.preloaded.clear();
        for (const entry of this.assets.values()) {
            entry.abort.abort();
            entry.asset?.dispose();
            entry.asset = null;
        }
        this.assets.clear();
    }
}

/** The optional direct-mesh backend; no Pixi runtime, canvas or fixed atlas. */
export function createAueSpineRuntime(): SpineRuntime {
    return new AueRuntime();
}

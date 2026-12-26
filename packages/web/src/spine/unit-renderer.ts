import * as THREE from "three";
import type { AnimationModel } from "../presentation/model.js";
import type {
    BoardScene,
    FacingDirection,
    ProjectileView,
    UnitAnchor,
    UnitView,
    WorldCoord,
} from "../scene/index.js";
import {
    GRAPHIC,
    supportLift,
    supportTileKeys,
    unitVisualBaseY,
    worldToThree,
} from "../stage/space.js";
import { DeviceBodies } from "../stage/scenery/devices.js";
import { TacticalUnitRenderer, unitOpacity, type UnitRenderer } from "../stage/unit-renderer.js";
import { createAueSpineRuntime } from "./aue-runtime.js";
import type { AnimationBinding } from "../presentation/bindings.js";
import { legacyBinding } from "./legacy.js";
import type { SpineActor, SpineClips, SpineRuntime } from "./runtime.js";
import {
    idleName,
    loadSpineResources,
    type SpineMount,
    type SpineResource,
    type SpineResources,
    type SpineUnitResources,
} from "./resources.js";

export interface SpineRendererOptions {
    /** Caller-hosted normalized manifest, skeletons and textures. */
    readonly resourceBaseUrl: string;
    readonly deviceUrl?: (group: string, key: string) => string | undefined;
    /** Optional injection for hosts with their own compatible runtime. */
    readonly loadRuntime?: () => SpineRuntime | Promise<SpineRuntime>;
    readonly loadResources?: typeof loadSpineResources;
}

export interface SpinePreload {
    readonly definitionId: string;
    /** Omit while the placement is undecided to prepare both views. */
    readonly deployDirection?: FacingDirection | null;
}

interface ActorEntry {
    readonly resource: SpineResource;
    unit: UnitView;
    baseY: number;
    previewStartedAtMs?: number;
    actor: SpineActor | null;
    shadow?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    retired: boolean;
}

type BindingResult = AnimationBinding | undefined | Promise<AnimationBinding | undefined>;

function modelFor(
    views: SpineUnitResources,
    direction: FacingDirection | null | undefined,
): SpineResource {
    return direction === "UP" ? (views.back ?? views.front) : views.front;
}

function mirrored(unit: UnitAnchor): boolean {
    return (unit.horizontalFacing ?? unit.deployDirection) === "LEFT";
}

function mountPosition(
    unit: UnitAnchor,
    baseY: number,
    resource: SpineResource,
    point: SpineMount,
    entry: ActorEntry | undefined,
    pose: "current" | "strike",
): THREE.Vector3 {
    const left = mirrored(unit);
    const clip = unit.clip;
    if (
        point.bone &&
        clip &&
        entry?.actor?.object.parent &&
        entry.resource === resource &&
        entry.unit.definitionId === unit.definitionId &&
        entry.unit.preview === undefined
    ) {
        const { actor, unit: shown } = entry;
        const matches =
            shown.clip?.name === clip.name &&
            shown.clip.loop === clip.loop &&
            shown.clip.localSeconds === clip.localSeconds &&
            mirrored(shown) === left;
        const position =
            matches && actor.bonePosition
                ? actor.bonePosition(point.bone, pose)
                : actor.bonePositionAt?.(point.bone, pose, clip, left);
        if (position) {
            // Bone queries use the displayed origin even when sampling a past pose.
            return worldToThree(unit.position, baseY)
                .sub(worldToThree(shown.position, entry.baseY))
                .add(position);
        }
    }
    const [x, y, z] = point.offset;
    return worldToThree(unit.position, baseY).addScaledVector(
        new THREE.Vector3(left ? -x : x, y, z),
        resource.modelScale ?? 1,
    );
}

function mountSeed(key: string, attack: number): number {
    let hash = 2166136261;
    for (const character of `${key}/${attack}`) {
        hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    }
    return (hash ^ (hash >>> 16)) >>> 0;
}

function retire(entry: ActorEntry): void {
    entry.retired = true;
    entry.shadow?.removeFromParent();
    entry.shadow?.material.dispose();
    entry.actor?.object.removeFromParent();
    entry.actor?.dispose();
}

/** Optional body renderer. Tactical shell, positioning, selection and fallback remain shared. */
export class SpineUnitRenderer implements UnitRenderer {
    readonly group = new THREE.Group();
    private readonly devices?: DeviceBodies;
    private readonly shell: UnitRenderer = new TacticalUnitRenderer(
        (unit) => this.actors.get(unit.key)?.actor?.object ?? this.devices?.body(unit.key) ?? null,
    );
    private readonly departing = new THREE.Group();
    private readonly actors = new Map<string, ActorEntry>();
    private readonly ghosts = new Map<string, ActorEntry>();
    private readonly bindings = new Map<string, BindingResult>();
    private readonly ready: Promise<void>;
    private resources: SpineResources | null = null;
    private runtime: SpineRuntime | null | undefined;
    private shadowReady?: Promise<void>;
    private shadow?: { texture: THREE.Texture; geometry: THREE.PlaneGeometry };
    private revision?: number;
    private disposed = false;

    constructor(options: SpineRendererOptions) {
        if (options.deviceUrl) {
            this.devices = new DeviceBodies(options.deviceUrl);
        }
        this.group.add(this.shell.group, this.departing);
        this.ready = this.initialize(options);
    }

    private binding(id: string, views: SpineUnitResources, retry = false): BindingResult {
        const cached = this.bindings.get(id);
        if (!views.loadBinding || cached || (!retry && this.bindings.has(id))) {
            return cached;
        }
        const pending = views
            .loadBinding()
            .catch(() => undefined)
            .then((binding) => {
                this.bindings.set(id, binding);
                return binding;
            });
        this.bindings.set(id, pending);
        return pending;
    }

    async preload(units: readonly SpinePreload[]): Promise<void> {
        await this.ready;
        if (!this.runtime || !this.resources) {
            return;
        }
        try {
            const models = new Set<SpineResource>();
            const bindings = new Set<BindingResult>();
            for (const unit of units) {
                const views = this.resources.resolve(unit.definitionId);
                if (!views) {
                    continue;
                }
                bindings.add(this.binding(unit.definitionId, views, true));
                models.add(modelFor(views, unit.deployDirection));
                if (unit.deployDirection === undefined && views.back) {
                    models.add(views.back);
                }
            }
            await Promise.allSettled([
                ...bindings,
                this.shadowReady,
                this.runtime.preload?.([...models]),
            ]);
        } catch {
            // A custom backend may still be able to create individual actors.
        }
    }

    resolveAnimation(
        definitionId: string,
        direction: FacingDirection | null,
        skillSlot: number | null,
    ): AnimationModel | undefined | Promise<AnimationModel | undefined> {
        if (this.runtime === undefined) {
            return this.ready.then(() => this.resolveAnimation(definitionId, direction, skillSlot));
        }
        const views = this.resources?.resolve(definitionId);
        if (!views || !this.runtime?.resolveClips) {
            return undefined;
        }
        const resource = modelFor(views, direction);
        const clips = this.runtime.resolveClips(resource);
        if (!clips) {
            return undefined;
        }
        const binding = this.binding(definitionId, views);
        const model = (table: AnimationBinding | undefined, info: SpineClips | undefined) =>
            info && this.runtime
                ? {
                      binding: table ?? legacyBinding(resource.animations, skillSlot),
                      duration: (name: string) => info.duration(name),
                  }
                : undefined;
        if (binding instanceof Promise || clips instanceof Promise) {
            return Promise.all([binding, clips])
                .then(([table, info]) => model(table, info))
                .catch(() => undefined);
        }
        return model(binding, clips);
    }

    sync(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
        camera?: THREE.Camera,
        scene?: BoardScene,
    ): void {
        this.devices?.sync(units);
        if (this.runtime && this.resources) {
            try {
                if (scene && scene.revision !== this.revision) {
                    this.revision = scene.revision;
                    this.clearActors("unready");
                }
                this.syncActors(units, scene?.departures ?? [], surfaceHeightAt);
                this.shell.sync(units, surfaceHeightAt, dtSeconds, camera, scene);
                this.runtime.render(camera);
                return;
            } catch {
                // A failed optional GPU backend must never take the board down with it.
                this.clearActors();
                this.runtime.dispose();
                this.runtime = null;
            }
        }
        this.shell.sync(units, surfaceHeightAt, dtSeconds, camera, scene);
    }

    private syncActors(
        units: readonly UnitView[],
        departures: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
    ): void {
        const supports = supportTileKeys(units);
        const present = new Set(units.filter((unit) => unit.present).map((unit) => unit.key));
        const leaving = new Set(departures.map((unit) => unit.key));
        for (const [key, entry] of this.actors) {
            if (!present.has(key)) {
                this.actors.delete(key);
                if (leaving.has(key) && !this.ghosts.has(key)) {
                    this.ghosts.set(key, entry);
                } else {
                    retire(entry);
                }
            }
        }
        for (const [key, entry] of this.ghosts) {
            if (!leaving.has(key)) {
                this.ghosts.delete(key);
                retire(entry);
            }
        }
        for (const unit of units) {
            if (unit.present) {
                this.syncActor(unit, this.actors, surfaceHeightAt, supports);
            }
        }
        for (const unit of departures) {
            this.syncActor(unit, this.ghosts, surfaceHeightAt, supports);
        }
    }

    private syncActor(
        unit: UnitView,
        entries: Map<string, ActorEntry>,
        surfaceHeightAt: (world: WorldCoord) => number,
        supports: ReadonlySet<string>,
    ): void {
        const views =
            unit.bodyEffect || unit.visualKind === "PROJECTILE"
                ? undefined
                : this.resources!.resolve(unit.definitionId);
        const resource = views && modelFor(views, unit.deployDirection);
        let entry = entries.get(unit.key);
        if (
            entry &&
            (entry.resource !== resource ||
                entry.unit.definitionId !== unit.definitionId ||
                (entry.unit.preview !== undefined) !== (unit.preview !== undefined))
        ) {
            retire(entry);
            entries.delete(unit.key);
            entry = undefined;
        }
        if (!resource) {
            return;
        }
        if (!entry) {
            entry = this.create(unit, resource);
            entries.set(unit.key, entry);
        }
        entry.unit = unit;
        const surfaceY = surfaceHeightAt(unit.position);
        const lift = supportLift(unit, supports);
        entry.baseY = unitVisualBaseY(unit, surfaceY) + lift;
        const actor = entry.actor;
        if (!actor) {
            return;
        }
        actor.setFacing(mirrored(unit));
        const opacity = unitOpacity(unit);
        actor.setOpacity(opacity);
        const figure = unit.visualKind === "OPERATOR" || unit.visualKind === "ENEMY";
        if (this.shadow) {
            if (!entry.shadow) {
                const material = new THREE.MeshBasicMaterial({
                    map: this.shadow.texture,
                    transparent: true,
                    depthWrite: false,
                });
                entry.shadow = new THREE.Mesh(this.shadow.geometry, material);
                entry.shadow.renderOrder = -2;
                this.group.add(entry.shadow);
            }
            entry.shadow.visible = actor.object.visible;
            entry.shadow.material.opacity = 0.5 * opacity;
            entry.shadow.position.set(
                unit.position[0],
                surfaceY + lift + 0.012,
                -unit.position[1] + (figure ? GRAPHIC.south : 0),
            );
        }
        if (unit.preview !== undefined || !unit.clip) {
            let localSeconds = 0;
            if (unit.preview !== undefined) {
                const now = performance.now();
                entry.previewStartedAtMs ??= now;
                localSeconds = (now - entry.previewStartedAtMs) / 1000;
            }
            actor.sample({ name: idleName(resource.animations), loop: true, localSeconds });
        } else {
            actor.sample(unit.clip);
        }
        if (entries === this.ghosts) {
            if (actor.object.parent !== this.departing) {
                this.departing.add(actor.object);
            }
            actor.object.position.copy(worldToThree(unit.position, entry.baseY));
            if (figure) {
                actor.object.position.y += GRAPHIC.up;
                actor.object.position.z += GRAPHIC.south;
            } else {
                actor.object.position.y += 0.02;
            }
        }
    }

    hideBodyMarker(key: string): void {
        this.shell.hideBodyMarker?.(key);
    }

    pickUnit(raycaster: THREE.Raycaster): string | null {
        return this.shell.pickUnit(raycaster);
    }

    headHeightOffset(unit: UnitView): number {
        return this.shell.headHeightOffset(unit);
    }

    private mountSource(unit: UnitAnchor) {
        const entry =
            unit.key === undefined
                ? undefined
                : (this.actors.get(unit.key) ?? this.ghosts.get(unit.key));
        if (unit.definitionId === undefined) {
            return { resource: entry?.resource, entry };
        }
        const views = this.resources?.resolve(unit.definitionId);
        return { resource: views && modelFor(views, unit.deployDirection), entry };
    }

    launchAnchor(unit: UnitAnchor, shot: ProjectileView, baseY: number): THREE.Vector3 | null {
        const source = shot.launchSource ?? unit;
        const { resource, entry } = this.mountSource(source);
        const mounts = resource?.mounts;
        if (!resource || !mounts) {
            return null;
        }
        const groups = mounts.projectiles;
        const group = groups && Object.hasOwn(groups, shot.kind) ? groups[shot.kind] : undefined;
        let point = mounts.muzzle;
        if (group?.points.length) {
            const index = source.attackIndex ?? 0;
            const choice = group.random ? mountSeed(source.key ?? "", index) : index;
            point = group.points[choice % group.points.length];
        }
        return point
            ? mountPosition(source, baseY, resource, point, entry, shot.launchPose ?? "current")
            : null;
    }

    hitAnchor(unit: UnitAnchor, baseY: number): THREE.Vector3 | null {
        return this.fxAnchor(unit, "HIT", baseY);
    }

    fxAnchor(unit: UnitAnchor, name: string, baseY: number): THREE.Vector3 | null {
        const { resource, entry } = this.mountSource(unit);
        const mounts = resource?.mounts;
        const named = mounts?.named;
        let point = named && Object.hasOwn(named, name) ? named[name] : undefined;
        if (name === "MUZZLE") {
            point = mounts?.muzzle;
        } else if (name === "HIT") {
            point = mounts?.hit;
        }
        return resource && point
            ? mountPosition(unit, baseY, resource, point, entry, "current")
            : null;
    }

    headAnchor(unit: UnitView, camera: THREE.Camera): THREE.Vector3 | null {
        const actor = this.actors.get(unit.key)?.actor;
        if (actor === undefined || actor === null || actor.object.parent === null) {
            return null;
        }
        const foot = actor.object.getWorldPosition(new THREE.Vector3());
        const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
        return foot.addScaledVector(up, actor.headHeight + 0.08);
    }

    dispose(): void {
        this.disposed = true;
        this.clearActors();
        this.shadow?.geometry.dispose();
        this.shadow?.texture.dispose();
        this.devices?.dispose();
        this.shell.dispose();
        this.runtime?.dispose();
        this.runtime = null;
    }

    private async initialize(options: SpineRendererOptions): Promise<void> {
        try {
            const resources = await (options.loadResources ?? loadSpineResources)(
                options.resourceBaseUrl,
            );
            if (this.isDisposed()) {
                return;
            }
            const runtime = await (options.loadRuntime ?? createAueSpineRuntime)();
            if (this.disposed) {
                runtime.dispose();
                return;
            }
            this.resources = resources;
            this.runtime = runtime;
            if (resources.shadowUrl) {
                this.shadowReady = this.loadShadow(resources.shadowUrl);
            }
        } catch {
            this.runtime = null;
        }
    }

    private async loadShadow(url: string): Promise<void> {
        try {
            const image = await new THREE.ImageLoader().loadAsync(url);
            if (this.disposed) {
                return;
            }
            const texture = new THREE.Texture(image);
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.needsUpdate = true;
            const geometry = new THREE.PlaneGeometry(
                0.95,
                (0.95 * 1.05 * image.height) / image.width,
            );
            geometry.rotateX(-Math.PI / 2);
            this.shadow = { texture, geometry };
        } catch {
            // A missing ground sprite must not disable Spine bodies.
        }
    }

    private isDisposed(): boolean {
        return this.disposed;
    }

    private create(unit: UnitView, resource: SpineResource): ActorEntry {
        const entry: ActorEntry = {
            resource,
            unit,
            actor: null,
            baseY: 0,
            retired: false,
        };
        void this.runtime!.create(resource)
            .then((actor) => {
                if (entry.retired) {
                    actor.dispose();
                } else {
                    entry.actor = actor;
                }
            })
            .catch(() => {
                // Keep the tactical fallback until the revision, instance or resource changes.
            });
        return entry;
    }

    private clearActors(scope: "all" | "unready" = "all"): void {
        for (const entries of [this.actors, this.ghosts]) {
            for (const [key, entry] of entries) {
                if (scope === "all" || !entry.actor) {
                    retire(entry);
                    entries.delete(key);
                }
            }
        }
    }
}

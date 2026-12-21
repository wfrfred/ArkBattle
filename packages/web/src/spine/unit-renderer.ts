import * as THREE from "three";
import type {
    FacingDirection,
    ProjectileView,
    UnitAnchor,
    UnitView,
    WorldCoord,
} from "../scene/index.js";
import { unitVisualBaseY, worldToThree } from "../stage/space.js";
import { TacticalUnitRenderer, unitOpacity, type UnitRenderer } from "../stage/unit-renderer.js";
import { ActorAnimation } from "./animation.js";
import type { SpineCue, SpineFrame, SpineUnitFrame } from "./frame.js";
import { createAueSpineRuntime } from "./aue-runtime.js";
import type { SpineActor, SpineRuntime } from "./runtime.js";
import {
    loadSpineResources,
    type SpineMount,
    type SpineResource,
    type SpineResources,
    type SpineUnitResources,
} from "./resources.js";

export interface SpineRendererOptions {
    /** Caller-hosted normalized manifest, skeletons and textures. */
    readonly resourceBaseUrl: string;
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
    readonly pending: SpineCue[];
    unit: UnitView;
    loading: boolean;
    initialized: boolean;
    actor: SpineActor | null;
    animation: ActorAnimation | null;
}

interface DepartingActor {
    readonly actor: SpineActor;
    readonly animation: ActorAnimation;
}

function modelFor(
    views: SpineUnitResources,
    direction: FacingDirection | null | undefined,
): SpineResource {
    return direction === "UP" ? (views.back ?? views.front) : views.front;
}

function deathOffset(
    unit: UnitView,
    cue: Extract<SpineCue, { type: "REMOVED" }>,
    surfaceHeightAt: (world: WorldCoord) => number,
): THREE.Vector3 {
    const previousY = unitVisualBaseY(unit, surfaceHeightAt(unit.position));
    const departureY = unitVisualBaseY(
        { role: unit.role, layer: cue.layer ?? unit.layer },
        surfaceHeightAt(cue.position),
    );
    return worldToThree(cue.position, departureY).sub(worldToThree(unit.position, previousY));
}

function mountPosition(
    unit: UnitAnchor,
    baseY: number,
    resource: SpineResource,
    point: SpineMount,
    actor: SpineActor | null | undefined,
    pose: "current" | "strike",
): THREE.Vector3 {
    if (point.bone && actor?.bonePosition) {
        const position = actor.bonePosition(point.bone, pose);
        if (position) {
            return position;
        }
    }
    const [x, y, z] = point.offset;
    const left = (unit.horizontalFacing ?? unit.deployDirection) === "LEFT";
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

/** Optional body renderer. Tactical shell, positioning, selection and fallback remain shared. */
export class SpineUnitRenderer implements UnitRenderer {
    readonly group = new THREE.Group();
    private readonly shell = new TacticalUnitRenderer(
        (unit) => this.actors.get(unit.key)?.actor?.object ?? null,
    );
    private readonly departing = new THREE.Group();
    private readonly actors = new Map<string, ActorEntry>();
    private readonly ghosts: DepartingActor[] = [];
    private readonly ready: Promise<void>;
    private resources: SpineResources | null = null;
    private runtime: SpineRuntime | null = null;
    private frame: SpineFrame | null = null;
    private revision: number | null = null;
    private lastTime: number | null = null;
    private disposed = false;

    constructor(options: SpineRendererOptions) {
        this.group.add(this.shell.group, this.departing);
        this.ready = this.initialize(options);
    }

    async preload(units: readonly SpinePreload[]): Promise<void> {
        await this.ready;
        if (!this.runtime || !this.resources) {
            return;
        }
        try {
            const models = new Set<SpineResource>();
            const bindings = new Set<Promise<unknown>>();
            for (const unit of units) {
                const views = this.resources.resolve(unit.definitionId);
                if (!views) {
                    continue;
                }
                if (views.loadBinding) {
                    bindings.add(views.loadBinding());
                }
                models.add(modelFor(views, unit.deployDirection));
                if (unit.deployDirection === undefined && views.back) {
                    models.add(views.back);
                }
            }
            await Promise.allSettled([...bindings, this.runtime.preload?.([...models])]);
        } catch {
            // A custom backend may still be able to create individual actors.
        }
    }

    /** The composition root supplies one frame immediately before stage.render(). */
    setFrame(frame: SpineFrame): void {
        this.frame = frame;
    }

    sync(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
        camera?: THREE.Camera,
    ): void {
        if (this.runtime === null || this.resources === null) {
            this.frame = null;
            this.shell.sync(units, surfaceHeightAt, dtSeconds);
            return;
        }
        try {
            this.syncSpine(units, surfaceHeightAt, dtSeconds, camera);
        } catch {
            // A failed optional GPU backend must never take the board down with it.
            this.clearActors();
            this.runtime.dispose();
            this.runtime = null;
            this.frame = null;
            this.shell.sync(units, surfaceHeightAt, dtSeconds);
        }
    }

    private syncSpine(
        units: readonly UnitView[],
        surfaceHeightAt: (world: WorldCoord) => number,
        dtSeconds: number,
        camera?: THREE.Camera,
    ): void {
        const frame = this.frame;
        this.frame = null;
        const time = frame?.timeSeconds ?? (this.lastTime ?? 0) + Math.max(0, dtSeconds);
        const reset = frame !== null && frame.revision !== this.revision;
        if (reset) {
            this.clearGhosts();
            for (const entry of this.actors.values()) {
                entry.pending.length = 0;
            }
            this.lastTime = Math.min(time, frame.cues[0]?.timeSeconds ?? time);
            this.revision = frame.revision;
        }
        const present = new Map(
            units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
        );
        if (reset) {
            // The first frame after a fork may already exclude units removed by its cues.
            const departures = new Map<string, string>();
            for (const cue of frame.cues) {
                if (cue.type === "REMOVED") {
                    departures.set(cue.unitKey, cue.definitionId);
                }
            }
            for (const [key, entry] of this.actors) {
                if (present.has(key)) {
                    continue;
                }
                if (
                    entry.unit.preview !== undefined ||
                    departures.get(key) !== entry.unit.definitionId
                ) {
                    this.remove(key, entry);
                } else {
                    entry.animation?.reset({ active: false });
                }
            }
        }
        const metadata = new Map<string, SpineUnitFrame>(
            frame?.units.map((unit) => [unit.unitKey, unit]),
        );
        for (const unit of present.values()) {
            const views =
                unit.bodyEffect || unit.visualKind === "PROJECTILE"
                    ? undefined
                    : this.resources!.resolve(unit.definitionId);
            const resource = views && modelFor(views, unit.deployDirection);
            const preview = unit.preview !== undefined;
            let entry = this.actors.get(unit.key);
            if (
                entry !== undefined &&
                (entry.unit.definitionId !== unit.definitionId ||
                    entry.resource !== resource ||
                    (entry.unit.preview !== undefined) !== preview)
            ) {
                this.remove(unit.key, entry);
                entry = undefined;
            }
            if (entry === undefined && views && resource) {
                entry = this.create(unit, resource, views);
            } else if (entry !== undefined) {
                entry.unit = unit;
            }
            if (entry?.actor !== null && entry?.actor !== undefined) {
                entry.actor.setFacing((unit.horizontalFacing ?? unit.deployDirection) === "LEFT");
                entry.actor.setOpacity(unitOpacity(unit));
                if (preview) {
                    entry.animation?.settle(unit, undefined);
                    entry.animation?.advance(Math.max(0, dtSeconds));
                    continue;
                }
                entry.animation?.configure(unit, metadata.get(unit.key));
                if (reset || !entry.initialized) {
                    entry.initialized = true;
                    const cues = [...entry.pending, ...(frame?.cues ?? [])];
                    // Infer the start mode from queued transitions, rather than replaying
                    // against the final snapshot or an abandoned future's visual state.
                    const firstSkillCue = cues.find(
                        (cue) =>
                            cue.unitKey === unit.key &&
                            (cue.type === "SKILL_ACTIVATED" || cue.type === "SKILL_ENDED"),
                    );
                    const firstStartupCue = cues.find(
                        (cue) =>
                            cue.unitKey === unit.key &&
                            (cue.type === "SKILL_STARTUP_STARTED" ||
                                cue.type === "SKILL_STARTUP_ENDED"),
                    );
                    entry.animation?.reset({
                        active:
                            firstSkillCue === undefined
                                ? unit.skill !== null && unit.skill.activation !== null
                                : firstSkillCue.type === "SKILL_ENDED",
                        starting:
                            firstStartupCue === undefined
                                ? (unit.skill?.startup ?? false)
                                : firstStartupCue.type === "SKILL_STARTUP_ENDED",
                        time: entry.pending[0]?.timeSeconds ?? this.lastTime ?? time,
                        frame: metadata.get(unit.key),
                    });
                }
                if (entry.animation !== null && entry.pending.length > 0) {
                    let at = entry.pending[0]!.timeSeconds;
                    for (const cue of entry.pending) {
                        entry.animation.advance(Math.max(0, cue.timeSeconds - at));
                        entry.animation.cue(cue);
                        at = cue.timeSeconds;
                    }
                    entry.animation.advance(Math.max(0, (this.lastTime ?? time) - at));
                    entry.pending.length = 0;
                }
            }
        }
        let cursor = this.lastTime ?? time;
        for (const cue of frame?.cues ?? []) {
            const at = Math.max(cursor, Math.min(time, cue.timeSeconds));
            this.advance(at - cursor);
            cursor = at;
            const entry = this.actors.get(cue.unitKey);
            if (entry === undefined || entry.unit.preview !== undefined) {
                continue;
            }
            if (cue.type === "REMOVED") {
                if (entry.unit.definitionId !== cue.definitionId) {
                    continue;
                }
                this.remove(
                    cue.unitKey,
                    entry,
                    cue.death ? deathOffset(entry.unit, cue, surfaceHeightAt) : undefined,
                );
            } else if (entry.loading) {
                // Loading is asynchronous even for a cached model. Preserve
                // recent visual facts so deployment/instant-skill cues survive.
                entry.pending.push(cue);
                if (entry.pending.length > 64) {
                    entry.pending.shift();
                }
            } else {
                entry.animation?.cue(cue);
            }
        }
        this.advance(Math.max(0, time - cursor));
        this.lastTime = time;
        for (const unit of present.values()) {
            // Discrete cues are replayed against the previous visual mode. The
            // final snapshot reconciles sustained state only after that replay.
            if (unit.preview === undefined) {
                this.actors.get(unit.key)?.animation?.settle(unit, metadata.get(unit.key));
            }
        }
        for (const [key, entry] of this.actors) {
            if (!present.has(key)) {
                this.remove(key, entry);
            }
        }
        this.shell.sync(units, surfaceHeightAt, dtSeconds);
        this.runtime!.render(camera);
    }

    hideBodyMarker(key: string): void {
        this.shell.hideBodyMarker(key);
    }

    pickUnit(raycaster: THREE.Raycaster): string | null {
        return this.shell.pickUnit(raycaster);
    }

    headHeightOffset(unit: UnitView): number {
        return this.shell.headHeightOffset(unit);
    }

    launchAnchor(unit: UnitView, shot: ProjectileView, baseY: number): THREE.Vector3 | null {
        const entry = this.actors.get(unit.key);
        const mounts = entry?.resource.mounts;
        if (!entry || !mounts) {
            return null;
        }
        const groups = mounts.projectiles;
        const group = groups && Object.hasOwn(groups, shot.kind) ? groups[shot.kind] : undefined;
        let point = mounts.muzzle;
        if (group?.points.length) {
            const index = entry.animation?.attackIndex ?? 0;
            const choice = group.random ? mountSeed(unit.key, index) : index;
            point = group.points[choice % group.points.length];
        }
        if (!point) {
            return null;
        }
        const time = shot.launchTimeSeconds ?? this.lastTime ?? 0;
        const pose = entry.animation?.launchPose(time) ?? "current";
        return mountPosition(unit, baseY, entry.resource, point, entry.actor, pose);
    }

    hitAnchor(unit: UnitAnchor, baseY: number): THREE.Vector3 | null {
        const entry = unit.key === undefined ? undefined : this.actors.get(unit.key);
        const views =
            !entry && unit.definitionId ? this.resources?.resolve(unit.definitionId) : undefined;
        const resource = entry?.resource ?? (views && modelFor(views, unit.deployDirection));
        const point = resource?.mounts?.hit;
        return resource && point
            ? mountPosition(unit, baseY, resource, point, entry?.actor, "current")
            : null;
    }

    headAnchor(unit: UnitView, camera: THREE.Camera): THREE.Vector3 | null {
        const actor = this.actors.get(unit.key)?.actor;
        if (actor === undefined || actor === null || actor.object.parent === null) {
            return null;
        }
        const foot = actor.object.getWorldPosition(new THREE.Vector3());
        const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
        // Same foot-depth projection as the artwork; no perspective enlargement
        // or sideways drift from projecting an artificial vertical world height.
        return foot.addScaledVector(up, actor.headHeight + 0.08);
    }

    dispose(): void {
        this.disposed = true;
        this.clearActors();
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
            if (this.isDisposed()) {
                runtime.dispose();
                return;
            }
            this.resources = resources;
            this.runtime = runtime;
        } catch {
            // The tactical renderer is available even without local assets or WebGL support.
        }
    }

    private isDisposed(): boolean {
        return this.disposed;
    }

    private create(unit: UnitView, resource: SpineResource, views: SpineUnitResources): ActorEntry {
        const key = unit.key;
        const entry: ActorEntry = {
            resource,
            unit,
            actor: null,
            animation: null,
            loading: true,
            initialized: false,
            pending: [],
        };
        this.actors.set(key, entry);
        const binding = views.loadBinding?.();
        void Promise.all([this.runtime!.create(resource), binding?.catch(() => undefined)])
            .then(([actor, binding]) => {
                entry.loading = false;
                if (this.disposed || this.actors.get(key) !== entry) {
                    actor.dispose();
                    return;
                }
                try {
                    const idle =
                        typeof resource.animations.idle === "string"
                            ? resource.animations.idle
                            : resource.animations.idle?.loop;
                    if (idle === undefined || actor.animationDuration(idle) === undefined) {
                        actor.dispose();
                        entry.pending.length = 0;
                        return;
                    }
                    entry.actor = actor;
                    entry.animation = new ActorAnimation(actor, resource.animations, binding);
                } catch {
                    actor.dispose();
                    entry.pending.length = 0;
                }
            })
            .catch(() => {
                // Remember the attempted resource while the unit remains present.
                entry.loading = false;
                entry.pending.length = 0;
            });
        return entry;
    }

    private advance(seconds: number): void {
        for (const entry of this.actors.values()) {
            if (entry.unit.preview === undefined) {
                entry.animation?.advance(seconds);
            }
        }
        for (let index = this.ghosts.length - 1; index >= 0; index--) {
            const ghost = this.ghosts[index]!;
            ghost.animation.advance(seconds);
            if (ghost.animation.deathFinished()) {
                ghost.actor.object.removeFromParent();
                ghost.actor.dispose();
                this.ghosts.splice(index, 1);
            }
        }
    }

    private remove(key: string, entry: ActorEntry, deathOffset?: THREE.Vector3): void {
        this.actors.delete(key);
        if (entry.actor === null) {
            return;
        }
        if (deathOffset && entry.animation?.die() === true && entry.actor.object.parent !== null) {
            // Preserve the shell’s artwork offset while moving the ghost to the removal point.
            this.departing.attach(entry.actor.object);
            entry.actor.object.position.add(deathOffset);
            this.ghosts.push({ actor: entry.actor, animation: entry.animation });
        } else {
            entry.actor.object.removeFromParent();
            entry.actor.dispose();
        }
    }

    private clearGhosts(): void {
        for (const ghost of this.ghosts) {
            ghost.actor.object.removeFromParent();
            ghost.actor.dispose();
        }
        this.ghosts.length = 0;
    }

    private clearActors(): void {
        for (const [key, entry] of this.actors) {
            this.remove(key, entry);
        }
        this.clearGhosts();
    }
}

import * as THREE from "three";
import { FxInstance, rootAlong, rootAt, type Root } from "@aue/fx";
import type { BoardScene, EffectBurst, UnitAnchor, WorldCoord } from "../scene/index.js";
import type { EffectRenderer, ProjectilePose, UnitMounts } from "../stage/index.js";
import { supportLift, supportTileKeys, unitVisualBaseY, worldToThree } from "../stage/space.js";
import { FxAssets, type FxPreload } from "./assets.js";
import { effectRoot } from "./placement.js";

export interface FxRendererOptions {
    readonly resourceBaseUrl: string;
}

interface PendingBurst extends EffectBurst {
    readonly root?: Root;
}

interface ActiveBurst extends Pick<EffectBurst, "sequence" | "source" | "key"> {
    readonly follow?: { readonly unit: string; readonly mount: EffectBurst["mount"] };
}

interface Playback {
    readonly id: string;
    burst?: ActiveBurst;
    startedAtSeconds?: number;
    instance: FxInstance | null;
    drawn: boolean;
    dirty: boolean;
}

const MAX_WAIT_SECONDS = 0.2;
const STEP_SECONDS = 1 / 30;
const MAX_CATCH_UP_STEPS = 120;

function move(entry: Playback, instance: FxInstance, root: Root): void {
    const previous = instance.R;
    entry.dirty ||=
        root.o.some((v, i) => v !== previous.o[i]) ||
        root.ex.some((v, i) => v !== previous.ex[i]) ||
        root.ey.some((v, i) => v !== previous.ey[i]) ||
        root.ez.some((v, i) => v !== previous.ez[i]);
    instance.R = root;
}

function cameraAxes(camera: THREE.Camera) {
    const elements = camera.matrixWorld.elements;
    return {
        right: elements.slice(0, 3),
        up: elements.slice(4, 7),
        view: elements.slice(8, 11).map((value) => -value),
    };
}

function finished(instance: FxInstance): boolean {
    const { done, stopped } = instance;
    if (!done || stopped) {
        return done;
    }
    // AUE considers a particle-only effect finished during the hidden part of a looping clip.
    return !instance.sysAt.some((system) => {
        const animation = system?.p.an;
        return animation?.loop && animation.on?.includes(0);
    });
}

function advance(instance: FxInstance, dt: number): void {
    // AUE samples emission at the start of each step, including the initial zero-time step.
    const steps = Math.min(MAX_CATCH_UP_STEPS, Math.max(1, Math.ceil(dt / STEP_SECONDS)));
    let elapsed = 0;
    for (let i = 1; i <= steps; i++) {
        const next = dt * (i / steps);
        step(instance, next - elapsed);
        elapsed = next;
    }
}

function step(instance: FxInstance, dt: number): void {
    instance.step(dt);
    // Pinned AUE keeps burst keys from every completed loop. Only the current loop can fire again.
    for (const system of instance.sysAt) {
        if (!system?.p.loop || !system.fired.size) {
            continue;
        }
        const cycle = Math.floor(system.t / Math.max(0.01, system.p.dur));
        if (!system.fired.values().next().value?.startsWith(`${cycle}:`)) {
            system.fired.clear();
        }
    }
}

export class FxRenderer implements EffectRenderer {
    readonly group = new THREE.Group();
    readonly drawnBodies = new Set<string>();
    private readonly assets: FxAssets;
    private readonly live = new Map<FxInstance, Playback>();
    private readonly failed = new Set<string>();
    private attached = new Map<string, Playback>();
    private pending: PendingBurst[] = [];
    private lastSequence = -1;
    private readonly cameraMatrix = new THREE.Matrix4();
    private revision = 0;
    private time: number | null = null;

    constructor(options: FxRendererOptions) {
        this.assets = new FxAssets(options.resourceBaseUrl);
    }

    preload(options: FxPreload): Promise<void> {
        return this.assets.preload(options);
    }

    resolveEffects(definitionId: string) {
        return this.assets.resolveEffects(definitionId);
    }

    sync(
        scene: BoardScene,
        shots: readonly ProjectilePose[],
        surfaceHeightAt: (world: WorldCoord) => number,
        camera: THREE.Camera,
        mounts?: UnitMounts,
    ): ReadonlySet<string> {
        const { revision, timeSeconds: time } = scene;
        if (revision !== this.revision) {
            this.clear();
        }
        const previousTime = this.time ?? time;
        this.time = Math.max(time, previousTime);
        const dt = this.time - previousTime;
        this.revision = revision;
        const next = new Map<string, Playback>();
        for (const tile of scene.map.tiles) {
            const id = this.assets.lookup("tiles", tile.terrain);
            if (id) {
                const position: WorldCoord = [tile.col, tile.row];
                const origin = worldToThree(position, surfaceHeightAt(position));
                this.attach(
                    next,
                    `tile:${tile.col},${tile.row}`,
                    id,
                    "loop",
                    rootAt(origin.toArray(), 1),
                );
            }
        }
        let supports: Set<string> | undefined;
        const place = (unit: UnitAnchor, mount: EffectBurst["mount"] = "root") => {
            const surfaceY = surfaceHeightAt(unit.position);
            const baseY =
                unitVisualBaseY(unit, surfaceY) +
                supportLift(unit, (supports ??= supportTileKeys(scene.units)));
            return effectRoot(unit, mount, baseY, surfaceY, camera, mounts);
        };
        const claimed = new Set<string>();
        const ground = (position: WorldCoord) =>
            rootAt(worldToThree(position, surfaceHeightAt(position)).toArray(), 1);
        for (const shot of scene.projectiles) {
            const { area, key, kind } = shot;
            if (area) {
                claimed.add(key);
                for (const id of this.assets.attachments("projectileAreas", kind)) {
                    for (const [i, origin] of area.origins.entries()) {
                        this.attach(
                            next,
                            `area:${key}:${i}:${id}`,
                            id,
                            "loop",
                            ground(origin),
                            area.startedAtSeconds,
                        );
                    }
                }
            } else {
                for (const id of this.assets.attachments("projectileLoops", kind)) {
                    this.attach(
                        next,
                        `start:${key}:${id}`,
                        id,
                        "loop",
                        ground(shot.launchPosition ?? shot.position),
                        shot.launchTimeSeconds,
                    );
                }
            }
            for (const id of this.assets.attachments("projectileTargetLoops", kind)) {
                const unit =
                    shot.targetKey && scene.units.find((unit) => unit.key === shot.targetKey);
                this.attach(
                    next,
                    `target:${key}:${id}`,
                    id,
                    "loop",
                    unit ? place(unit, this.assets.projectileMount(id)) : ground(shot.position),
                    area?.startedAtSeconds ?? shot.launchTimeSeconds,
                );
            }
        }
        for (const shot of shots) {
            if (claimed.has(shot.key)) {
                continue;
            }
            const id = this.assets.lookup("projectiles", shot.kind);
            if (id === null) {
                claimed.add(shot.key);
            } else if (id) {
                const direction = [Math.cos(shot.heading), 0, -Math.sin(shot.heading)];
                this.attach(
                    next,
                    `trail:${shot.key}`,
                    id,
                    "trail",
                    rootAlong(shot.position.toArray(), direction),
                );
            }
        }
        for (const unit of scene.units) {
            if (unit.present && !unit.preview && unit.bodyEffect) {
                this.attach(next, `body:${unit.key}`, unit.bodyEffect, "loop", place(unit));
            }
        }
        for (const { key, unit, effect, mount, startedAtSeconds } of scene.attachments ?? []) {
            this.attach(
                next,
                `attachment:${key}`,
                effect,
                "loop",
                place(unit, mount),
                startedAtSeconds,
            );
        }
        for (const [key, entry] of this.attached) {
            const { instance } = entry;
            if (!instance || next.get(key) === entry) {
                continue;
            }
            if (key.startsWith("trail:")) {
                instance.stop();
                entry.dirty = true;
            } else if (this.live.delete(instance)) {
                this.group.remove(instance.group);
                instance.dispose();
            }
        }
        this.attached = next;
        this.bursts(scene, ground, place);

        const axes = cameraAxes(camera);
        const cameraMoved = !this.cameraMatrix.equals(camera.matrixWorld);
        this.cameraMatrix.copy(camera.matrixWorld);
        let owners: Map<string, UnitAnchor> | undefined;
        for (const [instance, entry] of this.live) {
            if (entry.burst && scene.stoppedBursts?.includes(entry.burst.sequence)) {
                instance.stop();
                entry.dirty = true;
            }
            const follow = entry.burst?.follow;
            if (follow && entry.drawn && !instance.stopped) {
                owners ??= new Map(
                    scene.units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
                );
                const owner = owners.get(follow.unit);
                if (owner) {
                    move(entry, instance, place(owner, follow.mount));
                }
            }
            if (!entry.dirty && dt === 0 && !cameraMoved) {
                continue;
            }
            try {
                if (!entry.drawn || dt > 0) {
                    const elapsed =
                        entry.startedAtSeconds === undefined
                            ? 0
                            : Math.max(0, time - entry.startedAtSeconds);
                    advance(instance, entry.drawn ? dt : elapsed);
                }
                if (!finished(instance)) {
                    instance.draw(axes);
                    entry.drawn = true;
                    entry.dirty = false;
                    continue;
                }
            } catch {
                this.failed.add(entry.id);
            }
            this.group.remove(instance.group);
            instance.dispose();
            entry.instance = null;
            this.live.delete(instance);
        }

        this.drawnBodies.clear();
        for (const unit of scene.units) {
            if (unit.bodyEffect && next.get(`body:${unit.key}`)?.instance) {
                this.drawnBodies.add(unit.key);
            }
        }
        for (const shot of shots) {
            if (next.get(`trail:${shot.key}`)?.instance) {
                claimed.add(shot.key);
            }
        }
        return claimed;
    }

    private bursts(
        scene: BoardScene,
        ground: (position: WorldCoord) => Root,
        place: (unit: UnitAnchor, mount: EffectBurst["mount"]) => Root,
    ): void {
        const waiting: PendingBurst[] = [];
        const deliver = (burst: PendingBurst) => {
            if (scene.stoppedBursts?.includes(burst.sequence)) {
                return;
            }
            const ids = this.assets.burstIds(burst.source, burst.key);
            if (!ids) {
                waiting.push(burst);
                return;
            }
            const { source, key, sequence, position, target } = burst;
            if (ids.length === 0) {
                return;
            }
            const anchor = target && { ...target, position };
            const start = source === "projectileStarts" || source === "projectileTargetStarts";
            let sharedRoot = burst.root;
            for (const id of ids) {
                const binding = start ? this.assets.projectileMount(id) : undefined;
                const mount = binding ?? burst.mount;
                let root: Root;
                if (anchor && binding) {
                    root = place(anchor, binding);
                } else {
                    sharedRoot ??= anchor ? place(anchor, mount) : ground(position);
                    root = sharedRoot;
                }
                const playback = this.play(id, "hit", root);
                if (playback) {
                    const follow =
                        target?.key && typeof mount === "object" && mount.follow
                            ? { unit: target.key, mount }
                            : undefined;
                    playback.burst = { sequence, source, key, ...(follow && { follow }) };
                } else if (playback === undefined) {
                    waiting.push({ ...burst, source: "prefab", key: id, root, mount });
                }
            }
        };
        // Only a previous miss can expire. A ready burst gets its first frame even after catch-up.
        for (const burst of this.pending) {
            if (scene.timeSeconds <= burst.timeSeconds + MAX_WAIT_SECONDS) {
                deliver(burst);
            }
        }
        for (const burst of scene.bursts ?? []) {
            if (burst.sequence <= this.lastSequence) {
                continue;
            }
            this.lastSequence = burst.sequence;
            deliver(burst);
        }
        this.pending = waiting;
    }

    private attach(
        next: Map<string, Playback>,
        key: string,
        id: string,
        kind: "loop" | "trail",
        root: Root,
        startedAtSeconds?: number,
    ): void {
        if (next.has(key)) {
            return;
        }
        const entry = this.attached.get(key);
        if (entry?.id === id && (entry.instance || kind === "loop")) {
            // A finite attachment can finish before its owner releases the key.
            if (entry.instance) {
                move(entry, entry.instance, root);
            }
            next.set(key, entry);
            return;
        }
        const playback = this.play(id, kind, root, key.startsWith("tile:") ? -3 : 10);
        if (playback) {
            if (startedAtSeconds !== undefined) {
                playback.startedAtSeconds = startedAtSeconds;
            }
            next.set(key, playback);
        }
    }

    private play(
        id: string,
        kind: "loop" | "trail" | "hit",
        root: Root,
        order = 10,
    ): Playback | null | undefined {
        if (this.failed.has(id)) {
            return null;
        }
        const prefab = this.assets.get(id);
        if (!prefab) {
            return prefab;
        }
        try {
            const instance = new FxInstance(prefab.effect, root, {
                kind,
                order,
                tex: prefab.textures,
            });
            const entry = { id, instance, drawn: false, dirty: true };
            this.live.set(instance, entry);
            this.group.add(instance.group);
            return entry;
        } catch {
            this.failed.add(id);
            return null;
        }
    }

    private clear(): void {
        this.time = null;
        for (const instance of this.live.keys()) {
            instance.dispose();
        }
        this.group.clear();
        this.live.clear();
        this.attached.clear();
        this.drawnBodies.clear();
        this.pending = [];
        this.lastSequence = -1;
    }

    dispose(): void {
        this.clear();
        this.assets.dispose();
    }
}

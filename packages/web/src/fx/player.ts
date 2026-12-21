import * as THREE from "three";
import { FxInstance, rootAlong, rootAt, type Root } from "@aue/fx";
import type { BoardScene, EffectBurst, UnitAnchor, WorldCoord } from "../scene/index.js";
import type { EffectRenderer, ProjectilePose, UnitMounts } from "../stage/index.js";
import {
    chestAt,
    supportLift,
    supportTileKeys,
    unitVisualBaseY,
    worldToThree,
} from "../stage/space.js";
import { FxAssets, type FxPreload } from "./assets.js";

export interface FxRendererOptions {
    readonly resourceBaseUrl: string;
}

interface PendingBurst extends Pick<EffectBurst, "source" | "key" | "timeSeconds"> {
    readonly root: Root;
}

const MAX_WAIT_SECONDS = 0.2;
const STEP_SECONDS = 1 / 30;
const MAX_CATCH_UP_STEPS = 120;

function unitRoot(unit: UnitAnchor, baseY: number): Root {
    // Unit prefabs are authored upright with their origin at the feet.
    return {
        o: worldToThree(unit.position, baseY).toArray(),
        ex: [1, 0, 0],
        ey: [0, 1, 0],
        ez: [0, 0, -1],
    };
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
    private readonly live = new Map<FxInstance, { id: string; drawn: boolean; dirty: boolean }>();
    private readonly failed = new Set<string>();
    private attached = new Map<string, FxInstance>();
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
        const next = new Map<string, FxInstance>();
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
        for (const shot of shots) {
            const id = this.assets.lookup("projectiles", shot.kind);
            if (id) {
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
        let supports: Set<string> | undefined;
        const baseY = (unit: UnitAnchor) =>
            unitVisualBaseY(unit, surfaceHeightAt(unit.position)) +
            supportLift(unit, (supports ??= supportTileKeys(scene.units)));
        for (const unit of scene.units) {
            if (unit.present && !unit.preview && unit.bodyEffect) {
                this.attach(
                    next,
                    `body:${unit.key}`,
                    unit.bodyEffect,
                    "loop",
                    unitRoot(unit, baseY(unit)),
                );
            }
        }
        for (const { key, unit, effect } of scene.attachments ?? []) {
            const identity = `attachment:${key}`;
            if (!next.has(identity)) {
                this.attach(next, identity, effect, "loop", unitRoot(unit, baseY(unit)));
            }
        }
        for (const [key, instance] of this.attached) {
            if (next.get(key) === instance) {
                continue;
            }
            if (key.startsWith("trail:")) {
                instance.stop();
                const entry = this.live.get(instance);
                if (entry) {
                    entry.dirty = true;
                }
            } else if (this.live.delete(instance)) {
                this.group.remove(instance.group);
                instance.dispose();
            }
        }
        this.attached = next;
        this.bursts(scene, surfaceHeightAt, baseY, camera, mounts);

        const axes = cameraAxes(camera);
        const cameraMoved = !this.cameraMatrix.equals(camera.matrixWorld);
        this.cameraMatrix.copy(camera.matrixWorld);
        for (const [instance, entry] of this.live) {
            if (!entry.dirty && dt === 0 && !cameraMoved) {
                continue;
            }
            try {
                // New effects must show their first frame even after a long catch-up step.
                if (!entry.drawn || dt > 0) {
                    advance(instance, entry.drawn ? dt : 0);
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
            this.live.delete(instance);
        }

        this.drawnBodies.clear();
        for (const unit of scene.units) {
            if (unit.bodyEffect) {
                const body = next.get(`body:${unit.key}`);
                if (body && this.live.has(body)) {
                    this.drawnBodies.add(unit.key);
                }
            }
        }
        const claimed = new Set<string>();
        for (const shot of shots) {
            const instance = next.get(`trail:${shot.key}`);
            if (instance && this.live.has(instance)) {
                claimed.add(shot.key);
            }
        }
        return claimed;
    }

    private bursts(
        scene: BoardScene,
        surfaceHeightAt: (world: WorldCoord) => number,
        baseY: (unit: UnitAnchor) => number,
        camera: THREE.Camera,
        mounts?: UnitMounts,
    ): void {
        const waiting: PendingBurst[] = [];
        const deliver = (burst: PendingBurst) => {
            const ids = this.assets.burstIds(burst.source, burst.key);
            if (!ids) {
                waiting.push(burst);
                return;
            }
            for (const id of ids) {
                if (this.play(id, "hit", burst.root) === undefined) {
                    waiting.push({ ...burst, source: "prefab", key: id });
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
            const { source, key, timeSeconds, position, target, mount } = burst;
            let root: Root;
            if (!target) {
                root = rootAt(worldToThree(position, surfaceHeightAt(position)).toArray(), 1);
            } else {
                const unit = { ...target, position };
                const height = baseY(unit);
                if (mount === "root") {
                    root = unitRoot(unit, height);
                } else {
                    const point =
                        mounts?.hitAnchor?.(unit, height) ?? chestAt(position, height, camera);
                    root = rootAt(point.toArray(), 1);
                }
            }
            deliver({ source, key, timeSeconds, root });
        }
        this.pending = waiting;
    }

    private attach(
        next: Map<string, FxInstance>,
        key: string,
        id: string,
        kind: "loop" | "trail",
        root: Root,
    ): void {
        const previous = this.attached.get(key);
        const entry = previous && this.live.get(previous);
        if (previous && entry?.id === id) {
            entry.dirty =
                root.o.some((v, i) => v !== previous.R.o[i]) ||
                root.ex.some((v, i) => v !== previous.R.ex[i]);
            previous.R = root;
            next.set(key, previous);
            return;
        }
        const instance = this.play(id, kind, root, key.startsWith("tile:") ? -3 : 10);
        if (instance) {
            next.set(key, instance);
        }
    }

    private play(
        id: string,
        kind: "loop" | "trail" | "hit",
        root: Root,
        order = 10,
    ): FxInstance | null | undefined {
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
            this.live.set(instance, { id, drawn: false, dirty: true });
            this.group.add(instance.group);
            return instance;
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

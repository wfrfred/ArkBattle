import * as THREE from "three";
import { FxInstance, rootAlong, rootAt, type Root } from "@aue/fx";
import type { BoardScene, UnitAnchor, WorldCoord } from "../scene/index.js";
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
    readonly ticksPerSecond: number;
}

interface PendingHit {
    readonly source: "hits" | "projectileHits" | "prefab";
    readonly key: string;
    readonly root: Root;
    readonly time: number;
}

const MAX_EFFECTS = 160;

function unitLoopKey(key: string, effect: string): string {
    return `unit-loop:${key.length}:${key}:${effect}`;
}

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
    private readonly live = new Map<FxInstance, { id: string; drawn: boolean }>();
    private readonly failed = new Set<string>();
    private attached = new Map<string, FxInstance>();
    private pending: PendingHit[] = [];
    private lastImpacts: BoardScene["impacts"];
    private readonly cameraMatrix = new THREE.Matrix4();
    private revision = 0;
    private time: number | null = null;

    constructor(private readonly options: FxRendererOptions) {
        if (!Number.isFinite(options.ticksPerSecond) || options.ticksPerSecond <= 0) {
            throw new RangeError("ticksPerSecond must be positive and finite");
        }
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
        const revision = scene.revision ?? 0;
        const time = (scene.tick + scene.alpha) / this.options.ticksPerSecond;
        if (revision !== this.revision || (this.time !== null && time < this.time)) {
            this.clear();
        }
        const dt = time - (this.time ?? time);
        this.time = time;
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
                    shot.key,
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
            if (!unit.present || unit.preview || (!unit.bodyEffect && !unit.loopEffects?.length)) {
                continue;
            }
            const root = unitRoot(unit, baseY(unit));
            if (unit.bodyEffect) {
                this.attach(
                    next,
                    unitLoopKey(unit.key, unit.bodyEffect),
                    unit.bodyEffect,
                    "loop",
                    root,
                );
            }
            for (const id of unit.loopEffects ?? []) {
                const key = unitLoopKey(unit.key, id);
                if (!next.has(key)) {
                    this.attach(next, key, id, "loop", root);
                }
            }
        }
        for (const [key, instance] of this.attached) {
            if (next.get(key) !== instance) {
                if (key.startsWith("unit-loop:")) {
                    if (this.live.delete(instance)) {
                        this.group.remove(instance.group);
                        instance.dispose();
                    }
                    continue;
                }
                instance.stop();
                const entry = this.live.get(instance);
                if (entry && dt === 0) {
                    entry.drawn = false;
                }
            }
        }
        this.attached = next;
        this.hits(scene, surfaceHeightAt, baseY, camera, time, mounts);

        const axes = cameraAxes(camera);
        const cameraMoved = !this.cameraMatrix.equals(camera.matrixWorld);
        this.cameraMatrix.copy(camera.matrixWorld);
        for (const [instance, entry] of this.live) {
            if (entry.drawn && dt === 0 && !cameraMoved) {
                continue;
            }
            try {
                // New effects must show their first frame even after a long catch-up step.
                advance(instance, entry.drawn ? dt : 0);
                if (!finished(instance)) {
                    instance.draw(axes);
                    entry.drawn = true;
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
                const body = next.get(unitLoopKey(unit.key, unit.bodyEffect));
                if (body && this.live.has(body)) {
                    this.drawnBodies.add(unit.key);
                }
            }
        }
        const claimed = new Set<string>();
        for (const shot of shots) {
            const instance = this.attached.get(shot.key);
            if (instance && this.live.has(instance)) {
                claimed.add(shot.key);
            }
        }
        return claimed;
    }

    private hits(
        scene: BoardScene,
        surfaceHeightAt: (world: WorldCoord) => number,
        baseY: (unit: UnitAnchor) => number,
        camera: THREE.Camera,
        time: number,
        mounts?: UnitMounts,
    ): void {
        if (scene.impacts?.length && scene.impacts !== this.lastImpacts) {
            const positions = mounts?.hitAnchor
                ? new Map(scene.units.map((unit) => [unit.key, unit.position]))
                : undefined;
            const hitRoot = (unit: UnitAnchor) => {
                const y = baseY(unit);
                const { key, ...sample } = unit;
                const current = key && positions?.get(key);
                // A keyed Spine mount can return a bone at the actor's new world position.
                const anchor =
                    current && current[0] === unit.position[0] && current[1] === unit.position[1]
                        ? unit
                        : sample;
                const point = mounts?.hitAnchor?.(anchor, y) ?? chestAt(unit.position, y, camera);
                return rootAt(point.toArray(), 1);
            };
            for (const impact of scene.impacts) {
                if (impact.type === "UNIT_EFFECT") {
                    const root = unitRoot(impact.target, baseY(impact.target));
                    this.pending.push({ source: "prefab", key: impact.effect, root, time });
                } else if (impact.type === "PROJECTILE_IMPACT") {
                    const root = impact.target
                        ? hitRoot(impact.target)
                        : rootAt(
                              worldToThree(
                                  impact.position,
                                  surfaceHeightAt(impact.position),
                              ).toArray(),
                              1,
                          );
                    this.pending.push({ source: "projectileHits", key: impact.kind, root, time });
                } else {
                    const key =
                        impact.kind === "HEAL" || impact.kind === "ARTS"
                            ? impact.kind
                            : impact.target.side === "ALLY"
                              ? "ENEMY"
                              : "PHYSICAL";
                    this.pending.push({ source: "hits", key, root: hitRoot(impact.target), time });
                }
            }
        }
        this.lastImpacts = scene.impacts;
        if (!this.pending.length) {
            return;
        }
        const waiting: PendingHit[] = [];
        for (const hit of this.pending) {
            if (time - hit.time > 0.2) {
                continue;
            }
            if (hit.source === "projectileHits") {
                const ids = this.assets.projectileHits(hit.key);
                if (!ids) {
                    waiting.push(hit);
                    continue;
                }
                for (const id of ids) {
                    if (this.play(id, "hit", hit.root) === undefined) {
                        waiting.push({ ...hit, source: "prefab", key: id });
                    }
                }
            } else {
                const id = hit.source === "hits" ? this.assets.lookup("hits", hit.key) : hit.key;
                if (!id || this.play(id, "hit", hit.root) === undefined) {
                    waiting.push(hit);
                }
            }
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
        const instance =
            previous && this.live.get(previous)?.id === id
                ? previous
                : this.play(id, kind, root, key.startsWith("tile:") ? -3 : 10);
        if (instance) {
            instance.R = root;
            next.set(key, instance);
        }
    }

    private play(
        id: string,
        kind: "loop" | "trail" | "hit",
        root: Root,
        order = 10,
    ): FxInstance | null | undefined {
        if (this.failed.has(id) || this.live.size >= MAX_EFFECTS) {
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
            this.live.set(instance, { id, drawn: false });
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
        this.lastImpacts = undefined;
    }

    dispose(): void {
        this.clear();
        this.assets.dispose();
    }
}

import * as THREE from "three";
import { FxInstance, rootAlong, rootAt, type Root } from "@aue/fx";
import type { BoardScene, WorldCoord } from "../scene/index.js";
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
    readonly kind: string;
    readonly root: Root;
    readonly time: number;
}

const MAX_EFFECTS = 160;

function cameraAxes(camera: THREE.Camera) {
    const elements = camera.matrixWorld.elements;
    return {
        right: elements.slice(0, 3),
        up: elements.slice(4, 7),
        view: elements.slice(8, 11).map((value) => -value),
    };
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
        for (const [key, instance] of this.attached) {
            if (next.get(key) !== instance) {
                instance.stop();
                const entry = this.live.get(instance);
                if (entry && dt === 0) {
                    entry.drawn = false;
                }
            }
        }
        this.attached = next;
        this.hits(scene, surfaceHeightAt, camera, time, mounts);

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
                if (!instance.done) {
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

        const rendered = new Set<string>();
        for (const shot of shots) {
            const instance = this.attached.get(shot.key);
            if (
                instance &&
                this.live.has(instance) &&
                instance.group.visible &&
                instance.group.children.some((child) => child.visible)
            ) {
                rendered.add(shot.key);
            }
        }
        return rendered;
    }

    private hits(
        scene: BoardScene,
        surfaceHeightAt: (world: WorldCoord) => number,
        camera: THREE.Camera,
        time: number,
        mounts?: UnitMounts,
    ): void {
        if (scene.impacts?.length && scene.impacts !== this.lastImpacts) {
            const supports = supportTileKeys(scene.units);
            for (const impact of scene.impacts) {
                const unit = impact.target;
                const baseY =
                    unitVisualBaseY(unit, surfaceHeightAt(unit.position)) +
                    supportLift(unit, supports);
                const point =
                    mounts?.hitAnchor?.(unit, baseY) ?? chestAt(unit.position, baseY, camera);
                const root = rootAt(point.toArray(), 1);
                const kind =
                    impact.kind === "HEAL" || impact.kind === "ARTS"
                        ? impact.kind
                        : unit.side === "ALLY"
                          ? "ENEMY"
                          : "PHYSICAL";
                this.pending.push({ kind, root, time });
            }
        }
        this.lastImpacts = scene.impacts;
        this.pending = this.pending.filter((hit) => {
            if (time - hit.time > 0.2) {
                return false;
            }
            const id = this.assets.lookup("hits", hit.kind);
            return !id || this.play(id, "hit", hit.root) === undefined;
        });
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
            previous && this.live.get(previous)?.id === id ? previous : this.play(id, kind, root);
        if (instance) {
            instance.R = root;
            next.set(key, instance);
        }
    }

    private play(
        id: string,
        kind: "loop" | "trail" | "hit",
        root: Root,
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
                order: kind === "loop" ? -3 : 10,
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
        this.pending = [];
        this.lastImpacts = undefined;
    }

    dispose(): void {
        this.clear();
        this.assets.dispose();
    }
}

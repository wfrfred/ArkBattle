import { Effect } from "@stronghold/effect";
import type * as THREE from "three";
import type { BoardScene, EffectBurst, UnitAnchor, WorldCoord } from "../scene/index.js";
import type { EffectRenderer, ProjectilePose, UnitMounts } from "../stage/index.js";
import { supportLift, supportTileKeys, unitVisualBaseY } from "../stage/space.js";
import { FxAssets } from "./assets.js";
import { FxFrame } from "./frame.js";
import type { FxPreload, FxRendererOptions } from "./options.js";
import { effectRoot, groundRoot, projectileRoot, type Placement } from "./placement.js";

interface PendingBurst extends EffectBurst {
    readonly root?: Placement;
}

interface ActiveBurst extends Pick<EffectBurst, "sequence" | "source" | "key"> {
    readonly follow?: { readonly unit: string; readonly mount: EffectBurst["mount"] };
}

interface Playback {
    readonly id: string;
    space: Placement["space"];
    burst?: ActiveBurst;
    startedAtSeconds?: number;
    instance: Effect | null;
    started: boolean;
    drawn: boolean;
}

const MAX_WAIT_SECONDS = 0.2;

function position(instance: Effect, root: Placement): void {
    if (root.mirror !== undefined && instance.def.rotY >= 0) {
        instance.place({ ...root, mirror: false, flipY: root.mirror });
    } else {
        instance.place(root);
    }
}

export class FxRenderer implements EffectRenderer {
    private readonly frame = new FxFrame();
    readonly drawnBodies = new Set<string>();
    private readonly assets: FxAssets;
    private readonly live = new Map<Effect, Playback>();
    private readonly failed = new Set<string>();
    private attached = new Map<string, Playback>();
    private pending: PendingBurst[] = [];
    private lastSequence = -1;
    private seed = 0;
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
        if (this.frame.disabled) {
            this.clear();
            return new Set();
        }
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
                const origin = groundRoot(position, surfaceHeightAt(position));
                origin.space = "terrain";
                this.attach(next, `tile:${tile.col},${tile.row}`, id, "loop", origin);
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
        const ground = (position: WorldCoord) => groundRoot(position, surfaceHeightAt(position));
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
                this.attach(
                    next,
                    `trail:${shot.key}`,
                    id,
                    "trail",
                    projectileRoot(shot.position, shot.heading),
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
                instance.stop({ hit: true });
            } else {
                this.live.delete(instance);
            }
        }
        this.attached = next;
        this.bursts(scene, ground, place);

        this.frame.begin(camera, time);
        let owners: Map<string, UnitAnchor> | undefined;
        for (const [instance, entry] of this.live) {
            if (entry.burst && scene.stoppedBursts?.includes(entry.burst.sequence)) {
                instance.stop();
            }
            const follow = entry.burst?.follow;
            if (follow && entry.started && instance.state === "play") {
                owners ??= new Map(
                    scene.units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
                );
                const owner = owners.get(follow.unit);
                if (owner) {
                    position(instance, place(owner, follow.mount));
                }
            }
            try {
                const elapsed =
                    entry.startedAtSeconds === undefined
                        ? 0
                        : Math.max(0, time - entry.startedAtSeconds);
                instance.update(entry.started ? dt : elapsed);
                entry.started = true;
                if (!instance.done) {
                    entry.drawn = this.frame.collect(instance, entry.space);
                    continue;
                }
            } catch {
                this.failed.add(entry.id);
            }
            entry.drawn = false;
            entry.instance = null;
            this.live.delete(instance);
        }

        this.drawnBodies.clear();
        for (const unit of scene.units) {
            if (unit.bodyEffect && next.get(`body:${unit.key}`)?.drawn) {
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

    get hasGround(): boolean {
        return this.frame.ground.length > 0;
    }

    draw(renderer: THREE.WebGLRenderer, layer: "ground" | "over"): void {
        this.frame.draw(renderer, layer, this.assets);
    }

    private bursts(
        scene: BoardScene,
        ground: (position: WorldCoord) => Placement,
        place: (unit: UnitAnchor, mount: EffectBurst["mount"]) => Placement,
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
                let root: Placement;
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
        root: Placement,
        startedAtSeconds?: number,
    ): void {
        if (next.has(key)) {
            return;
        }
        const entry = this.attached.get(key);
        if (entry?.id === id && (entry.instance || kind === "loop")) {
            // A finite attachment can finish before its owner releases the key.
            if (entry.instance) {
                position(entry.instance, root);
                entry.space = root.space;
            }
            next.set(key, entry);
            return;
        }
        const playback = this.play(id, kind, root);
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
        root: Placement,
    ): Playback | null | undefined {
        if (this.failed.has(id)) {
            return null;
        }
        const prefab = this.assets.get(id);
        if (!prefab) {
            return prefab;
        }
        try {
            const instance = new Effect(prefab, { lib: this.assets, seed: ++this.seed });
            position(instance, root);
            if (root.scale !== undefined) {
                for (let i = 7; i < 10; i++) {
                    instance.loc[i] = instance.loc[i]! * root.scale;
                }
            }
            // Transient events have no owner to stop a looping emitter.
            if (kind === "hit") {
                const duration = prefab.stats.duration ?? 0;
                instance.ttl = prefab.isLoop
                    ? 8
                    : duration > 0
                      ? Math.min(8, duration + prefab.delayToPlay + 0.5)
                      : 4;
            }
            const entry = { id, instance, space: root.space, started: false, drawn: false };
            this.live.set(instance, entry);
            return entry;
        } catch {
            this.failed.add(id);
            return null;
        }
    }

    private clear(): void {
        this.time = null;
        this.seed = 0;
        this.live.clear();
        this.attached.clear();
        this.drawnBodies.clear();
        this.pending = [];
        this.lastSequence = -1;
    }

    dispose(): void {
        this.clear();
        this.frame.dispose();
        this.assets.dispose();
    }
}

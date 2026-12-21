import {
    EMPTY_OVERLAY,
    type BoardOverlay,
    type BoardScene,
    type BoardSnapshot,
    type ClipSample,
    type EffectAttachment,
    type EffectBurst,
    type FloatingEventTone,
    type ProjectileBoundary,
    type ProjectileView,
    type UnitAnchor,
    type UnitSnapshot,
    type UnitView,
    type WorldCoord,
} from "../scene/index.js";
import type { AnimationModel } from "./model.js";
import type { BoundEffect } from "./effects.js";

type Attachments = Map<string, Map<string, Omit<EffectAttachment, "unit">>>;
import { Player } from "./player.js";

interface Departure {
    readonly player: Player;
    readonly unit: UnitView;
}

interface Label {
    readonly id: string;
    readonly position: WorldCoord;
    readonly text: string;
    readonly tone: FloatingEventTone;
    readonly start: number;
}

type Launch = Pick<
    ProjectileView,
    "launchPosition" | "launchTimeSeconds" | "launchSource" | "launchPose" | "sourceKey"
>;

const FLOAT_SECONDS = 0.85;
const PULSE_SECONDS = 0.26;
const FLASH_SECONDS = 0.2;
let nextRevision = 0;

function interpolate(start: WorldCoord, end: WorldCoord, alpha: number): WorldCoord {
    return [start[0] + (end[0] - start[0]) * alpha, start[1] + (end[1] - start[1]) * alpha];
}

function remaining(end: number | undefined, now: number, length: number): number {
    return end === undefined ? 0 : Math.min(1, Math.max(0, (end - now) / length));
}

function anchor(unit: UnitSnapshot): UnitAnchor {
    const {
        key,
        definitionId,
        position,
        tile,
        layer,
        side,
        role,
        occupancySlot,
        deployDirection,
        horizontalFacing,
    } = unit;
    return {
        key,
        definitionId,
        position,
        tile,
        layer,
        side,
        role,
        occupancySlot,
        deployDirection,
        horizontalFacing,
    };
}

export class BoardPresentation {
    private revision = 0;
    private sequence = 0;
    private previous!: BoardSnapshot;
    private current!: BoardSnapshot;
    private start = 0;
    private end = 0;
    private readonly players = new Map<string, Player>();
    private readonly departing = new Map<string, Departure>();
    private readonly jumps = new Map<string, WorldCoord>();
    private attachments: Attachments = new Map();
    private previousAttachments: Attachments = new Map();
    private readonly launches = new Map<string, Launch>();
    private readonly boundaries = new Map<string, ProjectileBoundary[]>();
    private readonly bursts: EffectBurst[] = [];
    private readonly stoppedBursts = new Set<number>();
    private floats: Label[] = [];
    private readonly pulses = new Map<string, number>();
    private readonly flashes = new Map<string, number>();

    get snapshot(): BoardSnapshot {
        return this.current;
    }

    reset(snapshot: BoardSnapshot, seconds: number): void {
        this.revision = ++nextRevision;
        this.sequence = 0;
        this.players.clear();
        this.departing.clear();
        this.jumps.clear();
        this.attachments.clear();
        this.previousAttachments.clear();
        this.launches.clear();
        for (const shot of snapshot.projectiles) {
            if (!shot.linked) {
                this.launches.set(shot.key, { launchPosition: shot.position });
            }
        }
        this.boundaries.clear();
        this.bursts.length = this.floats.length = 0;
        this.stoppedBursts.clear();
        this.pulses.clear();
        this.flashes.clear();
        this.previous = this.current = snapshot;
        this.start = this.end = seconds;
    }

    begin(snapshot: BoardSnapshot, seconds: number): void {
        this.previous = this.current;
        this.current = snapshot;
        this.start = this.end;
        this.end = seconds;
        this.jumps.clear();
        this.previousAttachments = this.attachments;
        this.attachments = new Map();
        for (const player of this.players.values()) {
            player.advanceTo(this.start);
        }
        for (const [key, { player }] of this.departing) {
            player.advanceTo(this.start);
            if (!player.current) {
                this.departing.delete(key);
            }
        }
        this.floats = this.floats.filter((label) => this.start - label.start < FLOAT_SECONDS);
        for (const times of [this.pulses, this.flashes]) {
            for (const [key, until] of times) {
                if (until <= this.start) {
                    times.delete(key);
                }
            }
        }
    }

    bind(key: string, model: AnimationModel, atSeconds: number): Player {
        const player = new Player(model);
        player.advanceTo(atSeconds);
        this.players.set(key, player);
        return player;
    }

    remove(key: string, departure?: UnitView): void {
        const player = this.players.get(key);
        if (player && departure) {
            this.departing.set(key, { player, unit: departure });
        }
        this.players.delete(key);
        this.pulses.delete(key);
        this.flashes.delete(key);
    }

    relocate(key: string, position: WorldCoord): void {
        this.jumps.set(key, position);
    }

    emit(effect: Omit<EffectBurst, "sequence" | "timeSeconds">): number {
        this.bursts.push({ ...effect, sequence: ++this.sequence, timeSeconds: this.start });
        return this.sequence;
    }

    stopBurst(sequence: number): void {
        this.stoppedBursts.add(sequence);
    }

    attach(unit: string, slot: string, effect: BoundEffect, startedAtSeconds?: number): void {
        let layers = this.attachments.get(unit);
        if (!layers) {
            layers = new Map();
            this.attachments.set(unit, layers);
        }
        const previous = this.previousAttachments.get(unit)?.get(slot);
        const key = previous?.effect === effect.prefab ? previous.key : `effect:${++this.sequence}`;
        layers.set(slot, {
            key,
            effect: effect.prefab,
            ...(startedAtSeconds !== undefined && { startedAtSeconds }),
            ...(effect.mount && { mount: effect.mount }),
        });
    }

    float(position: WorldCoord, text: string, tone: FloatingEventTone): void {
        this.floats.push({
            position,
            tone,
            text,
            id: `float:${++this.sequence}`,
            start: this.start,
        });
    }

    hit(key: string): void {
        this.flashes.set(key, this.start + FLASH_SECONDS);
    }

    pulse(key: string): void {
        this.pulses.set(key, this.start + PULSE_SECONDS);
    }

    launch(key: string, position: WorldCoord, source: UnitAnchor | null) {
        const launch: Launch = {
            launchPosition: position,
            launchTimeSeconds: this.start,
            launchPose: "current",
            ...(source && { launchSource: source }),
            ...(source?.key && { sourceKey: source.key }),
        };
        this.launches.set(key, launch);
        return (pose: "strike" | "current", attackIndex: number, clip?: ClipSample) => {
            if (source && this.launches.get(key) === launch) {
                this.launches.set(key, {
                    ...launch,
                    launchPose: pose,
                    launchSource: { ...source, attackIndex, ...(clip && { clip }) },
                });
            }
        };
    }

    endProjectile(key: string): void {
        this.launches.delete(key);
        this.boundaries.delete(key);
    }

    settle(): void {
        for (const player of this.players.values()) {
            player.settle();
        }
        for (const unit of this.current.units) {
            if (!unit.present || !unit.loopEffects) {
                continue;
            }
            for (const effect of unit.loopEffects) {
                this.attach(unit.key, `loop:${effect}`, { prefab: effect });
            }
        }
        if (!this.current.projectiles.length || this.current === this.previous) {
            return;
        }
        const units = new Map(this.current.units.filter((u) => u.present).map((u) => [u.key, u]));
        const supports = new Set(
            this.current.units
                .filter((unit) => unit.present && unit.occupancySlot === "SUPPORT" && unit.tile)
                .map((unit) => String(unit.tile)),
        );
        for (const shot of this.current.projectiles) {
            if (shot.linked) {
                continue;
            }
            const unit = shot.targetKey ? units.get(shot.targetKey) : undefined;
            const clip = unit && this.players.get(unit.key)?.sample(this.end);
            const supported = unit?.occupancySlot === "OCCUPANT" && supports.has(String(unit.tile));
            const steps = this.boundaries.get(shot.key) ?? [];
            steps.push({
                tick: this.current.tick,
                position: shot.position,
                target: unit ? { ...anchor(unit), supported, ...(clip && { clip }) } : null,
            });
            this.boundaries.set(shot.key, steps);
        }
    }

    acknowledge(scene: BoardScene): void {
        if (scene.revision !== this.revision) {
            return;
        }
        for (const sequence of scene.stoppedBursts ?? []) {
            this.stoppedBursts.delete(sequence);
        }
        const delivered = scene.bursts?.at(-1)?.sequence;
        if (delivered !== undefined) {
            const first = this.bursts.findIndex((burst) => burst.sequence > delivered);
            this.bursts.splice(0, first < 0 ? this.bursts.length : first);
        }
        for (const [key, steps] of this.boundaries) {
            if (steps.at(-1)!.tick <= scene.tick) {
                this.boundaries.delete(key);
            } else if (steps[0]!.tick <= scene.tick) {
                this.boundaries.set(
                    key,
                    steps.filter((step) => step.tick > scene.tick),
                );
            }
        }
    }

    frame(alpha: number, overlay: BoardOverlay = EMPTY_OVERLAY): BoardScene {
        const fraction = Math.max(0, Math.min(1, alpha));
        const timeSeconds = this.start + (this.end - this.start) * fraction;
        const prior = new Map(this.previous.units.map((unit) => [unit.key, unit]));
        const attachments: EffectAttachment[] = [];
        const units = this.current.units.map((unit): UnitView => {
            const prev = prior.get(unit.key);
            const from = this.jumps.get(unit.key) ?? (prev?.present ? prev.position : undefined);
            const position =
                from && unit.present ? interpolate(from, unit.position, fraction) : unit.position;
            const clip = this.players.get(unit.key)?.sample(timeSeconds);
            const view = {
                ...unit,
                position,
                ...(clip && { clip }),
                attackPulse: remaining(this.pulses.get(unit.key), timeSeconds, PULSE_SECONDS),
                hitFlash: remaining(this.flashes.get(unit.key), timeSeconds, FLASH_SECONDS),
            };
            const mounted = this.attachments.get(unit.key);
            if (unit.present && mounted) {
                const target = { ...anchor(view), ...(clip && { clip }) };
                for (const effect of mounted.values()) {
                    attachments.push({ ...effect, unit: target });
                }
            }
            return view;
        });

        const departures: UnitView[] = [];
        for (const { player, unit } of this.departing.values()) {
            const clip = player.sample(timeSeconds);
            if (clip) {
                departures.push({ ...unit, clip });
            }
        }
        const priorShots = new Map(
            this.previous.projectiles.map((shot) => [shot.key, shot.position]),
        );
        const projectiles = this.current.projectiles.map((shot): ProjectileView => {
            const launch = this.launches.get(shot.key);
            const previousPosition =
                priorShots.get(shot.key) ?? launch?.launchPosition ?? shot.position;
            return {
                ...shot,
                ...launch,
                previousPosition,
                position: interpolate(previousPosition, shot.position, fraction),
                boundaries: this.boundaries.get(shot.key)?.slice() ?? [],
            };
        });
        return {
            revision: this.revision,
            tick: this.current.tick,
            timeSeconds,
            alpha: fraction,
            map: this.current.map,
            units,
            projectiles,
            attachments,
            departures,
            bursts: this.bursts.slice(),
            ...(this.stoppedBursts.size && { stoppedBursts: [...this.stoppedBursts] }),
            floatingEvents: this.floats.flatMap(({ start, ...label }) => {
                const progress = (timeSeconds - start) / FLOAT_SECONDS;
                return progress >= 1 ? [] : [{ ...label, progress }];
            }),
            overlay,
        };
    }
}

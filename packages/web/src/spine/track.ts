import { prepare, sample, type Channel, type Part } from "./channel.js";
import type { ChannelTime } from "./frame.js";
import type { AnimKey, Sequence, SpineBinding, TransitionTable } from "./bindings.js";
import type { SpineActor } from "./runtime.js";

export interface Request {
    readonly key: AnimKey;
    readonly owner: object;
    readonly factor?: number;
    readonly hold?: boolean;
    readonly next?: Request;
}

interface Playing {
    readonly request: Request;
    remaining: number;
    paused?: boolean;
}

interface PlayingChannel {
    readonly owner: object;
    timeline: Channel;
    part: Part;
}

export class Track {
    private time = 0;
    private active: PlayingChannel | undefined;
    private playing: Playing | undefined;

    constructor(
        private readonly actor: SpineActor,
        private readonly binding: SpineBinding,
    ) {}

    get owner() {
        return this.playing?.request.owner;
    }

    get key() {
        return this.playing?.request.key;
    }

    get finished() {
        return this.playing?.remaining === 0;
    }

    get needsPose() {
        return !this.playing || (this.finished && !this.playing.request.hold);
    }

    targets(key: AnimKey): boolean {
        const request = this.playing?.request;
        return (request?.next?.key ?? request?.key) === key;
    }

    reset(time: number): void {
        this.time = time;
        this.playing = undefined;
        this.active = undefined;
    }

    holdFrame(): void {
        if (this.playing) {
            this.playing.paused = true;
        }
    }

    release(cancelled: boolean): void {
        this.active = undefined;
        if (cancelled) {
            this.playing = undefined;
        } else if (this.playing) {
            const { key, owner } = this.playing.request;
            this.playing = { request: { key, owner }, remaining: 0 };
        }
    }

    play(request: Request, local?: TransitionTable, offset = 0): boolean {
        const from = this.key;
        if (from !== undefined) {
            const override = local?.[from]?.[request.key];
            const via =
                override === undefined ? this.binding.transitions[from]?.[request.key] : override;
            if (via === null) {
                return false;
            }
            if (via && this.start({ key: via, owner: request.owner, next: request })) {
                return true;
            }
        }
        return this.start(request, offset);
    }

    start(request: Request, offset = 0): boolean {
        const clip = this.binding.clips[request.key];
        const length = clip && this.actor.animationDuration(clip.name);
        const factor = request.factor ?? 1;
        if (!clip || !length || factor <= 0) {
            return false;
        }
        const speed = clip.speed / factor;
        if (!this.actor.play(clip.name, clip.loop, speed, offset)) {
            return false;
        }
        if (this.active?.owner !== request.owner) {
            this.active = undefined;
        }
        this.playing = { request, remaining: Math.max(0, length - offset) / speed };
        return true;
    }

    get channelOwner() {
        return this.active?.owner;
    }

    channel(owner: object, sequence: Sequence, time?: ChannelTime, local?: TransitionTable): void {
        if (this.active?.owner === owner) {
            return;
        }
        const timeline = prepare(
            sequence,
            time ?? { startedAtSeconds: this.time, endsAtSeconds: null },
            this.binding.clips,
            (name) => this.actor.animationDuration(name),
        );
        const current = sample(timeline, this.time);
        if (!current) {
            return;
        }
        const { part, offset, speed } = current;
        const request = { key: part.key, owner, hold: true, factor: part.speed / speed };
        if (this.play(request, local, offset)) {
            this.active = { owner, timeline, part };
        }
    }

    updateDeadline(owner: object, endsAtSeconds: number | null): void {
        if (this.active?.owner === owner && this.active.timeline.endsAtSeconds !== endsAtSeconds) {
            this.active.timeline = { ...this.active.timeline, endsAtSeconds };
            this.resample();
        }
    }

    resample(force = true): void {
        const channel = this.active;
        if (!channel) {
            return;
        }
        const { timeline, owner } = channel;
        if (timeline.endsAtSeconds !== null && this.time >= timeline.endsAtSeconds - 1e-8) {
            this.release(false);
            return;
        }
        const current = sample(timeline, this.time);
        if (!current || (!force && current.part === channel.part)) {
            return;
        }
        const { part, offset, speed } = current;
        if (this.start({ owner, key: part.key, hold: true, factor: part.speed / speed }, offset)) {
            this.active = { owner, timeline, part };
        }
    }

    finishChannel(owner: object, cancelled: boolean): boolean {
        if (this.active?.owner !== owner) {
            return false;
        }
        const { end, endsAtSeconds } = this.active.timeline;
        if (
            !cancelled &&
            endsAtSeconds === null &&
            end &&
            this.start({ key: end.key, owner: {} })
        ) {
            return false;
        }
        this.release(cancelled);
        return true;
    }

    advance(seconds: number, paused: boolean): number {
        this.time += seconds;
        if (paused) {
            return 0;
        }
        const remainder = this.advanceClip(seconds);
        this.resample(false);
        return remainder;
    }

    advanceClip(seconds: number): number {
        while (this.playing) {
            if (this.playing.paused) {
                return 0;
            }
            const { request, remaining } = this.playing;
            const consumed = Math.min(seconds, remaining);
            if (consumed > 0) {
                this.actor.advance(consumed);
            }
            this.playing.remaining -= consumed;
            seconds -= consumed;
            if (this.playing.remaining > 1e-8) {
                return 0;
            }
            this.playing.remaining = 0;
            if (request.next) {
                if (this.start(request.next)) {
                    continue;
                }
            } else if (request.hold) {
                if (seconds > 0) {
                    this.actor.advance(seconds);
                }
                return 0;
            }
            break;
        }
        return seconds;
    }
}

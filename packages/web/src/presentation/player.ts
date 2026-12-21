import type { ClipSample } from "../scene/index.js";
import type { AnimKey, TransitionTable } from "./bindings.js";
import { channel, resolve, sample, type Span, type Timeline } from "./channel.js";
import type { ClipLibrary } from "./model.js";

export interface PlaybackPlan {
    readonly key: AnimKey;
    readonly factor?: number;
    readonly hold?: boolean;
    readonly next?: PlaybackPlan;
    readonly transitions?: TransitionTable;
    readonly timeline?: Timeline;
}

export interface Playback {
    readonly key: AnimKey;
    readonly target: AnimKey;
    stop(): void;
    finish(end?: AnimKey): void;
}

interface Run {
    readonly fallback: boolean;
    plan: PlaybackPlan;
    spans: Span[];
}

function sameTarget(a: PlaybackPlan, b: PlaybackPlan): boolean {
    const x = a.timeline;
    const y = b.timeline;
    return (
        a.key === b.key &&
        a.factor === b.factor &&
        a.hold === b.hold &&
        x?.startedAtSeconds === y?.startedAtSeconds &&
        x?.begin === y?.begin &&
        x?.body === y?.body &&
        x?.end === y?.end &&
        (a.next && b.next ? sameTarget(a.next, b.next) : a.next === b.next)
    );
}

function locate(spans: readonly Span[], time: number): Span | undefined {
    return spans.find((span) => time >= span.start && time < span.end);
}

export class Player {
    private time = 0;
    private pausedAt: number | undefined;
    private fallback: PlaybackPlan | undefined;
    private active: { run: Run; playback: Playback } | undefined;
    private source: AnimKey | undefined;

    constructor(private readonly model: ClipLibrary) {}

    get current(): Playback | undefined {
        return this.active?.playback;
    }

    get fallbackPlayback(): Playback | undefined {
        const run = this.active?.run;
        return run?.fallback && this.fallback && sameTarget(run.plan, this.fallback)
            ? this.current
            : undefined;
    }

    play(plan: PlaybackPlan): Playback | undefined {
        return this.start(plan, false);
    }

    setFallback(plan: PlaybackPlan | undefined): void {
        this.fallback = plan;
        const run = this.active?.run;
        if (run && !run.fallback) {
            return;
        }
        if (!plan) {
            if (run) {
                this.release(undefined);
            }
        } else if (!run || !sameTarget(run.plan, plan)) {
            this.start(plan, true);
        } else {
            if (plan.timeline && run.plan.timeline?.endsAtSeconds !== plan.timeline.endsAtSeconds) {
                const updated = this.prepare(plan, this.pausedAt ?? this.time, true);
                if (!updated) {
                    this.release(this.current?.key);
                    return;
                }
                run.spans = updated.spans;
            }
            run.plan = plan;
        }
    }

    settle(): void {
        if (!this.active && this.fallback) {
            this.start(this.fallback, true);
        }
    }

    pause(): void {
        this.pausedAt ??= this.time;
    }

    resume(): void {
        if (this.pausedAt === undefined) {
            return;
        }
        const delay = this.time - this.pausedAt;
        this.pausedAt = undefined;
        const run = this.active?.run;
        if (run && !run.plan.timeline) {
            run.spans = run.spans.map((span) => ({
                ...span,
                start: span.start + delay,
                end: span.end + delay,
            }));
        }
        this.advanceTo(this.time);
    }

    advanceTo(timeSeconds: number): void {
        this.time = timeSeconds;
        if (!this.active || this.pausedAt !== undefined) {
            return;
        }
        const { run } = this.active;
        const last = run.spans.at(-1)!;
        if (timeSeconds < last.end) {
            return;
        }
        // At the boundary, leave the outgoing key available to same-time requests.
        const next = timeSeconds > last.end && this.after(run);
        if (next && locate(next.spans, timeSeconds)) {
            this.take(next);
        } else {
            this.release(next ? next.spans.at(-1)!.part.key : last.part.key);
        }
    }

    sample(timeSeconds: number): ClipSample | undefined {
        const time = this.pausedAt ?? timeSeconds;
        const run = this.active?.run;
        if (!run) {
            return undefined;
        }
        const at = time >= run.spans.at(-1)!.end ? this.after(run) : run;
        const span = at && locate(at.spans, time);
        return span && sample(span, time);
    }

    private after(run: Run): Run | undefined {
        if (run.fallback || !this.fallback) {
            return undefined;
        }
        const last = run.spans.at(-1)!;
        return this.prepare(this.fallback, last.end, true, last.part.key);
    }

    private start(plan: PlaybackPlan, fallback: boolean, direct = false): Playback | undefined {
        const from = direct ? undefined : (this.current?.key ?? this.source);
        const run = this.prepare(plan, this.time, fallback, from);
        return run && this.take(run);
    }

    private prepare(
        plan: PlaybackPlan,
        time: number,
        fallback: boolean,
        from?: AnimKey,
    ): Run | undefined {
        while (plan.factor === 0 && plan.next) {
            plan = plan.next;
        }
        const first = resolve(this.model, plan.key, plan.factor);
        if (!first && !plan.timeline) {
            return undefined;
        }
        const local = from && plan.transitions?.[from]?.[plan.key];
        const via =
            local === undefined && from ? this.model.binding.transitions[from]?.[plan.key] : local;
        if (via === null) {
            return undefined;
        }
        const spans: Span[] = [];
        let start = time;
        const transition = !plan.timeline && via && resolve(this.model, via);
        if (transition) {
            const end = start + transition.length / transition.speed;
            spans.push({ part: transition, target: plan.key, start, end });
            start = end;
        }
        for (let step: PlaybackPlan | undefined = plan; step; step = step.next) {
            if (step.factor === 0) {
                continue;
            }
            if (step.timeline) {
                spans.push(...channel(this.model, step.timeline, step.factor));
                if (step.timeline.endsAtSeconds === null) {
                    break;
                }
                start = step.timeline.endsAtSeconds;
                continue;
            }
            const part = step === plan ? first : resolve(this.model, step.key, step.factor);
            if (!part) {
                break;
            }
            const end =
                !step.next && (fallback || step.hold) ? Infinity : start + part.length / part.speed;
            spans.push({ part, target: step.next?.key ?? part.key, start, end });
            start = end;
        }
        return locate(spans, time) ? { fallback, plan, spans } : undefined;
    }

    private take(run: Run): Playback {
        this.source = undefined;
        if (this.pausedAt !== undefined) {
            this.pausedAt = this.time;
        }
        const current = () => locate(run.spans, this.pausedAt ?? this.time) ?? run.spans.at(-1)!;
        const playback: Playback = {
            get key() {
                return current().part.key;
            },
            get target() {
                return current().target;
            },
            stop: () => {
                if (this.current === playback) {
                    this.release(undefined);
                }
            },
            finish: (end) => {
                if (this.current !== playback) {
                    return;
                }
                this.release(playback.key);
                const { timeline, factor, transitions } = run.plan;
                if (end && (!timeline || timeline.endsAtSeconds === null)) {
                    this.start(
                        {
                            key: end,
                            ...(factor !== undefined && { factor }),
                            ...(transitions && { transitions }),
                        },
                        false,
                        !!timeline,
                    );
                }
            },
        };
        this.active = { run, playback };
        return playback;
    }

    private release(source: AnimKey | undefined): void {
        this.active = undefined;
        this.source = source;
    }
}

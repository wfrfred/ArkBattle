import type { Player, Playback, PlaybackPlan } from "../presentation/player.js";
import type { Timeline } from "../presentation/channel.js";
import type { AttackBinding } from "../presentation/bindings.js";
import type { UnitBindings } from "./bindings.js";

export interface Form {
    readonly active: boolean;
    readonly mode: string | null;
}

export interface Pose extends Form {
    readonly moving: boolean;
    readonly frozen: boolean;
    readonly stunned: boolean;
    readonly startup: boolean;
    readonly channel?: {
        readonly activation: ActivationPlayback;
        readonly startedAtSeconds: number;
        readonly endsAtSeconds: number | null;
    };
}

export interface ActivationPlayback {
    opening?: Playback;
    channel?: Playback;
    end?: string;
}

export interface ActionOpening extends Form {
    readonly factor: number;
    readonly begin: boolean;
    readonly startedAtSeconds: number;
    readonly restoring: boolean;
}

export interface ActionPlayback {
    readonly actionId: string;
    readonly variant: string | null;
    readonly session: boolean;
    readonly endOnRelease: boolean;
    readonly normalAttack?: boolean;
    readonly index: number;
    play?: Playback;
    strike?: AttackBinding;
    mode?: string;
}

function timelinePlan(timeline: Timeline, factor = 1): PlaybackPlan | undefined {
    const key = timeline.begin ?? timeline.body;
    return key ? { key, timeline, factor } : undefined;
}

export class UnitAnimation {
    private readonly sessions = new Map<string, ActionPlayback>();
    private launched: number | undefined;
    private lastStrike: ActionPlayback | undefined;

    constructor(
        readonly player: Player,
        readonly bindings: UnitBindings,
        private readonly hasStartup: boolean,
    ) {}

    private mode(form: Form): string {
        return this.bindings.mode(form.active, form.mode);
    }

    private plan(mode: string, plan: PlaybackPlan): PlaybackPlan {
        const transitions = this.bindings.animations(mode)?.transitions;
        return transitions ? { ...plan, transitions } : plan;
    }

    private opening(mode: string): string | undefined {
        return this.bindings.animations(mode)?.begin ?? this.bindings.skill?.begin;
    }

    private sustained(pose: Pose, mode: string): PlaybackPlan | undefined {
        const sequence = this.bindings.skill?.channel;
        if (!sequence || !pose.channel) {
            return undefined;
        }
        const { startedAtSeconds, endsAtSeconds } = pose.channel;
        const begin = sequence.begin ?? (!this.hasStartup ? this.opening(mode) : undefined);
        return timelinePlan({
            ...sequence,
            ...(begin && { begin }),
            startedAtSeconds,
            endsAtSeconds,
        });
    }

    synchronize(pose: Pose): void {
        const mode = this.mode(pose);
        const base = this.bindings.pose(mode);
        const player = this.player;
        const paused = pose.frozen || (pose.stunned && !base?.stun);
        if (paused) {
            player.pause();
        } else {
            player.resume();
        }
        const stunned = !paused && pose.stunned;
        const sustained = !stunned && !pose.startup && this.sustained(pose, mode);
        const idle =
            base?.idle ?? this.bindings.pose(this.mode({ active: false, mode: null }))?.idle;
        const key = stunned
            ? base?.stun
            : pose.startup
              ? (this.opening(mode) ?? idle)
              : pose.moving
                ? (base?.move ?? idle)
                : idle;
        if (stunned && player.current !== player.fallbackPlayback) {
            player.current?.stop();
        }
        const plan = sustained
            ? {
                  ...sustained,
                  ...(key && sustained.timeline?.endsAtSeconds != null && { next: { key } }),
              }
            : key && { key };
        player.setFallback(plan ? this.plan(mode, plan) : undefined);
        if (sustained && pose.channel && player.fallbackPlayback) {
            const { activation } = pose.channel;
            activation.channel = player.fallbackPlayback;
            if (sustained.timeline?.end) {
                activation.end = sustained.timeline.end;
            }
        }
    }

    deploy(form: Form): void {
        const key = this.bindings.table.animations.deploy;
        if (key) {
            this.player.play(this.plan(this.mode(form), { key }));
        }
    }

    transition(mode: string): void {
        const key =
            this.bindings.table.animations.events?.[mode] ??
            this.bindings.animations(mode)?.transition;
        if (key) {
            this.player.play(this.plan(mode, { key }));
        }
    }

    die(form: Form): boolean {
        const key = this.bindings.pose(this.mode(form))?.die;
        this.player.resume();
        this.player.setFallback(undefined);
        this.player.current?.stop();
        return !!key && !!this.player.play({ key });
    }

    beginSkill(form: Form, record: ActivationPlayback, startedAtSeconds: number): void {
        const mode = this.mode(form);
        const key = this.opening(mode);
        const start =
            key &&
            this.player.play(
                this.plan(mode, {
                    key,
                    timeline: { begin: key, startedAtSeconds, endsAtSeconds: null },
                }),
            );
        if (start) {
            record.opening = start;
        }
    }

    activate(form: Form, record: ActivationPlayback): void {
        const mode = this.mode(form);
        const skill = this.bindings.skill;
        if (skill?.channel) {
            return;
        }
        const key = (!this.hasStartup && this.opening(mode)) || skill?.cast?.[0]?.body;
        const start = key && this.player.play(this.plan(mode, { key }));
        if (start) {
            record.opening = start;
        }
    }

    stage(form: Form, record: ActivationPlayback, index: number): void {
        record.channel?.finish(record.end);
        const key = this.bindings.skill?.cast?.[index]?.body;
        const start = key && this.player.play(this.plan(this.mode(form), { key }));
        if (start) {
            record.opening = start;
        }
    }

    start(action: ActionPlayback, opening: ActionOpening): void {
        const { factor, begin, startedAtSeconds, restoring } = opening;
        const mode = this.mode(opening);
        const selection = this.bindings.action(mode, opening.active, action);
        if (!selection) {
            return;
        }
        const strike =
            "variants" in selection
                ? selection.variants[action.index % selection.variants.length]
                : selection;
        if (!strike) {
            return;
        }
        action.strike = strike;
        action.mode = mode;
        let plan: PlaybackPlan | undefined;
        if (strike.channel) {
            plan = timelinePlan(
                {
                    ...strike.channel,
                    startedAtSeconds,
                    endsAtSeconds: null,
                },
                factor,
            );
        } else if (!restoring) {
            const body = strike.body && {
                key: strike.body,
                factor,
                hold: !!strike.end || action.session,
            };
            if (strike.begin && begin) {
                const next = action.normalAttack === undefined && body;
                plan = { key: strike.begin, factor, hold: !next, ...(next && { next }) };
            } else if (body) {
                plan = body;
            }
        }
        if (plan) {
            this.take(action, this.plan(mode, plan));
        }
    }

    body(action: ActionPlayback, factor: number): void {
        const { mode, strike, play } = action;
        if (!mode || !strike?.body || (play && play !== this.player.current)) {
            return;
        }
        this.take(
            action,
            this.plan(mode, { key: strike.body, factor, hold: !!strike.end || action.session }),
        );
    }

    private take(action: ActionPlayback, plan: PlaybackPlan): void {
        const play = this.player.play(plan);
        if (!play) {
            return;
        }
        action.play = play;
        if (action.session) {
            this.sessions.set(action.actionId, action);
        }
        this.lastStrike = action;
        this.launched = undefined;
    }

    launch(time: number): { pose: "strike" | "current"; index: number } {
        const action = this.lastStrike;
        if (
            !action ||
            action.play !== this.player.current ||
            action.play?.key !== action.strike?.body
        ) {
            return { pose: "current", index: action?.index ?? 0 };
        }
        this.launched ??= time;
        return { pose: this.launched === time ? "strike" : "current", index: action.index };
    }

    end(action: ActionPlayback, cancelled: boolean): void {
        if (cancelled) {
            action.play?.stop();
            if (this.sessions.get(action.actionId) === action) {
                this.sessions.delete(action.actionId);
            }
        } else if (!action.session || action.strike?.channel) {
            this.finish(action);
        }
    }

    endSession(id: string): void {
        const action = this.sessions.get(id);
        if (action) {
            this.sessions.delete(id);
            this.finish(action);
        }
    }

    private finish(action: ActionPlayback): void {
        const end = action.strike?.channel?.end ?? action.strike?.end;
        const idle = action.mode && this.bindings.pose(action.mode)?.idle;
        action.play?.finish(end === idle ? undefined : end);
    }
}

import type { UnitView } from "../scene/index.js";
import { UnitBindings, type AttackBinding, type SpineBinding } from "./bindings.js";
import type { ActionStartCue, SpineCue, SpineUnitFrame } from "./frame.js";
import { legacyBinding } from "./legacy.js";
import type { SpineAnimations } from "./resources.js";
import type { SpineActor } from "./runtime.js";
import { Track, type Request } from "./track.js";

interface Action {
    readonly start: ActionStartCue;
    readonly strike: AttackBinding;
    readonly mode: string;
    factor: number;
}

const posture = {};
const death = {};
const startup = {};

export class ActorAnimation {
    private binding: UnitBindings;
    private track: Track;
    private legacySlot: number | null = null;
    private action: Action | undefined;
    private skill: { owner: number | undefined } | undefined;
    private starting = false;
    private startupOwner: number | undefined;
    private moving = false;
    private stunned = false;
    private frozen = false;
    private mode: string | null = null;
    private attackInterval: number | null = null;
    private attacks = 0;
    private firstLaunch: number | null = null;

    constructor(
        private readonly actor: SpineActor,
        private readonly roles: SpineAnimations,
        private readonly table?: SpineBinding,
    ) {
        const binding = table ?? legacyBinding(roles, null);
        this.binding = new UnitBindings(binding, null, null);
        this.track = new Track(actor, binding);
    }

    configure(unit: UnitView, frame: SpineUnitFrame | undefined): void {
        const slot = frame?.skillSlot ?? null;
        let table = this.binding.table;
        if (!this.table && this.legacySlot !== slot) {
            this.legacySlot = slot;
            table = legacyBinding(this.roles, slot);
            this.track = new Track(this.actor, table);
        }
        this.binding = new UnitBindings(
            table,
            unit.deployDirection,
            this.table ? (frame?.skillId ?? null) : "skill",
        );
        this.attackInterval = frame?.attackIntervalSeconds ?? null;
        this.mode = frame?.mode ?? null;
        const activation = frame?.activation;
        if (activation && this.skill?.owner === activation.owner && !frame.skillStage) {
            this.track.updateDeadline(this.skill, activation.endsAtSeconds);
        }
    }

    private get currentMode() {
        return this.binding.mode(this.skill !== undefined, this.mode);
    }

    private get pose() {
        return this.binding.pose(this.currentMode);
    }

    private get opening() {
        return this.binding.animations(this.currentMode)?.begin ?? this.binding.skill?.begin;
    }

    private play(request: Request, mode = this.currentMode): void {
        this.track.play(request, this.binding.animations(mode)?.transitions);
    }

    private rest(direct = false): void {
        if (this.track.owner === death || this.frozen) {
            return;
        }
        const pose = this.pose;
        const key = this.stunned
            ? pose?.stun
            : this.starting
              ? this.opening
              : this.moving
                ? (pose?.move ?? pose?.idle)
                : pose?.idle;
        if (!key) {
            return;
        }
        const owner = this.starting && !this.stunned ? startup : posture;
        if (this.track.owner === owner && this.track.targets(key)) {
            return;
        }
        const request = { key, owner, hold: true };
        if (direct) {
            this.track.start(request);
        } else {
            this.play(request);
        }
    }

    reset({
        active,
        starting = false,
        time = 0,
        frame,
    }: {
        active: boolean;
        starting?: boolean;
        time?: number;
        frame?: SpineUnitFrame | undefined;
    }): void {
        const { pendingAction: pending, activation, skillStage = 0 } = frame ?? {};
        this.track.reset(time);
        this.attacks = 0;
        this.firstLaunch = null;
        this.skill = active ? { owner: activation?.owner } : undefined;
        this.starting = starting;
        this.startupOwner = undefined;
        this.moving = frame?.moving ?? false;
        this.frozen = this.stunned = false;
        this.action = pending && this.resolveAction(pending);
        if (this.action?.strike.channel) {
            this.track.channel(this.action, this.action.strike.channel, pending?.channelTime);
        } else if (this.skill && skillStage === 0 && this.binding.skill?.channel) {
            this.track.channel(this.skill, this.binding.skill.channel, activation);
        }
        if (!this.track.owner) {
            this.rest(true);
        }
    }

    settle(unit: UnitView, frame: SpineUnitFrame | undefined): void {
        if (this.track.owner === death) {
            return;
        }
        const active = unit.skill !== null && unit.skill.activation !== null;
        if (!active) {
            this.skill = undefined;
        } else {
            this.skill ??= { owner: frame?.activation?.owner };
        }
        this.starting = unit.skill?.startup ?? false;
        this.moving = frame?.moving ?? false;
        const stunned = unit.statuses.some((s) => s.kind === "STUN");
        const frozen = unit.statuses.some((s) => s.kind === "FROZEN");
        const controlChanged = this.stunned !== stunned || this.frozen !== frozen;
        this.stunned = stunned;
        this.frozen = frozen;
        if (frozen) {
            return;
        }
        if (
            stunned ||
            this.starting ||
            this.track.owner === startup ||
            this.track.owner === posture ||
            this.track.needsPose
        ) {
            this.rest();
        } else if (controlChanged) {
            this.track.resample();
        }
    }

    private finishChannel(owner: object, cancelled: boolean): void {
        if (this.track.finishChannel(owner, cancelled)) {
            this.rest(cancelled);
        }
    }

    private release(cancelled: boolean): void {
        this.track.release(cancelled);
        this.rest(cancelled);
    }

    cue(cue: SpineCue): void {
        if (this.track.owner === death) {
            return;
        }
        switch (cue.type) {
            case "DEPLOYED": {
                const key = this.binding.table.animations.deploy;
                if (key) {
                    this.play({ key, owner: {} });
                }
                break;
            }
            case "MODE_TRANSITION": {
                const key =
                    this.binding.table.animations.events?.[cue.mode] ??
                    this.binding.animations(cue.mode)?.transition;
                if (key) {
                    this.play({ key, owner: {} }, cue.mode);
                }
                break;
            }
            case "ACTION_STARTED":
            case "ATTACK_STARTED":
                this.attack(cue);
                break;
            case "ATTACK_BODY_STARTED": {
                const current = this.action;
                if (
                    current &&
                    current.start.owner === cue.owner &&
                    current.strike.body &&
                    (this.track.owner === current || this.track.owner === posture)
                ) {
                    this.attackBody(current, cue.timeFactor);
                }
                break;
            }
            case "ACTION_RELEASED":
            case "ACTION_FINISHED":
            case "ACTION_CANCELLED":
            case "ATTACK_SESSION_ENDED":
                this.endAction(cue);
                break;
            case "SKILL_STARTUP_STARTED":
                this.starting = true;
                this.startupOwner = cue.owner;
                this.rest();
                break;
            case "SKILL_STARTUP_ENDED":
                if (
                    this.starting &&
                    (this.startupOwner === undefined || this.startupOwner === cue.owner)
                ) {
                    this.starting = false;
                    this.rest();
                }
                break;
            case "SKILL_ACTIVATED": {
                if (cue.owner !== undefined && cue.owner === this.skill?.owner) {
                    break;
                }
                const started = this.starting;
                this.starting = false;
                const skill = this.binding.skill;
                this.skill = { owner: cue.owner };
                if (skill?.channel && (skill.channel.begin || skill.channel.body)) {
                    this.track.channel(
                        this.skill,
                        skill.channel,
                        cue.channelTime,
                        this.binding.animations(this.currentMode)?.transitions,
                    );
                    break;
                }
                const key = (!started && this.opening) || skill?.cast?.[0]?.body;
                if (key) {
                    this.play({ key, owner: this.skill });
                } else if (
                    started ||
                    this.track.owner === posture ||
                    this.track.owner === undefined
                ) {
                    this.rest();
                }
                break;
            }
            case "SKILL_STAGE_STARTED": {
                if (!this.skill || this.skill.owner !== cue.owner) {
                    break;
                }
                this.finishChannel(this.skill, false);
                const key = this.binding.skill?.cast?.[cue.index]?.body;
                if (key) {
                    this.play({ key, owner: this.skill });
                }
                break;
            }
            case "SKILL_ENDED": {
                if (!this.skill || this.skill.owner !== cue.owner) {
                    break;
                }
                const previous = this.skill;
                this.skill = undefined;
                const cancelled = cue.end === "CANCELLED";
                if (this.track.channelOwner === previous) {
                    this.finishChannel(previous, cancelled);
                } else if (
                    cancelled &&
                    (this.track.owner === previous || this.track.owner === posture)
                ) {
                    this.release(true);
                } else if (this.track.owner === posture || this.track.needsPose) {
                    this.rest();
                }
                break;
            }
            case "REMOVED":
                break;
        }
    }

    private resolveAction(start: ActionStartCue): Action | undefined {
        const active = this.skill !== undefined;
        const mode = this.binding.mode(active, start.mode === undefined ? this.mode : start.mode);
        const selection = this.binding.action(mode, active, start);
        if (!selection) {
            return undefined;
        }
        const strike =
            "variants" in selection
                ? selection.variants[this.attackIndex % selection.variants.length]
                : selection;
        return (
            strike && {
                start,
                strike,
                mode,
                factor: start.timeFactor ?? this.attackFactor(strike.body),
            }
        );
    }

    private attack(cue: Extract<SpineCue, { type: "ATTACK_STARTED" | "ACTION_STARTED" }>): void {
        if (this.starting) {
            return;
        }
        if (
            cue.owner !== undefined &&
            this.action?.start.owner === cue.owner &&
            this.track.owner === this.action
        ) {
            return;
        }
        this.stunned = this.frozen = false;
        this.attacks++;
        const action = this.resolveAction(cue);
        if (!action) {
            return;
        }
        const { strike, mode, factor } = action;
        if (strike.channel) {
            this.track.channel(
                action,
                strike.channel,
                cue.channelTime,
                this.binding.animations(mode)?.transitions,
            );
        } else if (strike.begin && (cue.hasBegin || cue.type === "ACTION_STARTED")) {
            const next =
                cue.type === "ACTION_STARTED" && strike.body
                    ? { owner: action, key: strike.body, factor }
                    : undefined;
            this.play(
                { owner: action, key: strike.begin, hold: !next, factor, ...(next && { next }) },
                mode,
            );
        } else if (strike.body) {
            this.attackBody(action, factor);
        }
        if (this.track.owner === action) {
            this.action = action;
            this.firstLaunch = null;
        }
    }

    private attackFactor(key?: string) {
        const clip = key && this.binding.table.clips[key];
        const duration = clip && this.actor.animationDuration(clip.name);
        return duration && this.attackInterval ? Math.min(1, this.attackInterval / duration) : 1;
    }

    private attackBody(action: Action, factor = 1): void {
        const { start, strike, mode } = action;
        action.factor = factor;
        if (strike.body) {
            this.play(
                { owner: action, key: strike.body, factor, hold: !!strike.end || !!start.session },
                mode,
            );
        }
    }

    private endAction(
        cue: Extract<
            SpineCue,
            {
                type:
                    | "ATTACK_SESSION_ENDED"
                    | "ACTION_RELEASED"
                    | "ACTION_FINISHED"
                    | "ACTION_CANCELLED";
            }
        >,
    ): void {
        const action = this.action;
        if (!action) {
            return;
        }
        if (cue.type === "ATTACK_SESSION_ENDED") {
            if (!action.start.session || cue.actionId !== action.start.actionId) {
                return;
            }
        } else {
            if (cue.owner !== action.start.owner) {
                return;
            }
            if (cue.type === "ACTION_RELEASED" && !action.start.endOnRelease) {
                return;
            }
            if (cue.type === "ACTION_FINISHED" && action.start.session && !action.strike.channel) {
                if (this.track.owner === action) {
                    this.track.holdFrame();
                }
                return;
            }
        }
        this.action = undefined;
        if (this.track.owner !== action) {
            return;
        }
        const cancelled = cue.type === "ACTION_CANCELLED";
        if (this.track.channelOwner === action) {
            this.finishChannel(action, cancelled);
        } else if (!cancelled && action.strike.end && action.strike.end !== this.pose?.idle) {
            this.play({ key: action.strike.end, factor: action.factor, owner: {} }, action.mode);
        } else {
            this.release(cancelled);
        }
    }

    advance(seconds: number): void {
        const paused = this.frozen || (this.stunned && !this.pose?.stun);
        const remainder = this.track.advance(seconds, paused);
        if (!paused && this.track.needsPose) {
            this.rest();
            if (remainder > 0) {
                this.track.advanceClip(remainder);
            }
        }
    }

    die(): boolean {
        this.frozen = this.stunned = false;
        const key = this.pose?.die;
        return !!key && this.track.start({ key, owner: death, hold: true });
    }

    deathFinished(): boolean {
        return this.track.owner === death && this.track.finished;
    }

    get attackIndex(): number {
        return Math.max(0, this.attacks - 1);
    }

    launchPose(time: number): "current" | "strike" {
        if (
            !this.action ||
            this.track.owner !== this.action ||
            this.track.key !== this.action.strike.body
        ) {
            return "current";
        }
        this.firstLaunch ??= time;
        return this.firstLaunch === time ? "strike" : "current";
    }
}

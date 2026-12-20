import type { UnitView } from "../scene/index.js";
import {
    transition,
    resolveAction,
    resolveBindings,
    type AttackBinding,
    type SpineBinding,
} from "./bindings.js";
import type { SpineCue, SpineUnitFrame } from "./frame.js";
import type { SpineActor } from "./runtime.js";
import type { SpineAnimation, SpineAnimationSequence, SpineAnimations } from "./resources.js";

function sequence(value: SpineAnimation | undefined): SpineAnimationSequence {
    return typeof value === "string" ? { loop: value } : (value ?? {});
}

type Playback =
    | "rest"
    | "attackBegin"
    | "attack"
    | "actionBegin"
    | "action"
    | "skill"
    | "startup"
    | "transition"
    | "deploy"
    | "die";

export class ActorAnimation {
    private clip: string | null = null;
    private mode: Playback = "rest";
    private remaining = 0;
    private skillActive = false;
    private skillStartup = false;
    private stage = 0;
    private moving = false;
    private stunned = false;
    private bindings: ReturnType<typeof resolveBindings>;
    private legacySkill: SpineAnimationSequence = {};
    private down = false;
    private attackInterval: number | null = null;
    private strike: AttackBinding | undefined;
    private deferred: { readonly factor: number; readonly elapsed: number } | undefined;
    private attacks = 0;
    private firstLaunch: number | null = null;

    constructor(
        private readonly actor: SpineActor,
        private readonly roles: SpineAnimations,
        private readonly binding?: SpineBinding,
    ) {}

    configure(unit: UnitView, frame: SpineUnitFrame | undefined): void {
        this.down = unit.deployDirection === "DOWN";
        this.attackInterval = frame?.attackIntervalSeconds ?? null;
        this.bindings = resolveBindings(
            this.binding,
            frame?.skillId,
            unit.deployDirection,
            frame?.mode,
        );
        if (this.bindings) {
            return;
        }
        const slot = frame?.skillSlot;
        this.legacySkill = sequence(
            this.roles.skills === undefined
                ? this.roles.skill
                : slot === null || slot === undefined
                  ? undefined
                  : this.roles.skills[String(slot)],
        );
    }

    private get unitMode() {
        return (
            this.bindings?.current ??
            (this.skillActive ? this.bindings?.active : this.bindings?.base)
        );
    }

    private get opening() {
        if (!this.bindings) {
            return this.legacySkill.begin;
        }
        const skill = this.bindings.skill;
        return this.bindings.current?.begin ?? skill?.begin ?? skill?.channel?.begin;
    }

    settle(unit: UnitView, frame: SpineUnitFrame | undefined): void {
        this.skillActive = unit.skill !== null && unit.skill.activation !== null;
        const startup = unit.skill?.startup ?? false;
        const startupChanged = startup !== this.skillStartup;
        this.skillStartup = startup;
        this.moving = frame?.moving ?? false;
        const stunned = unit.statuses.some((s) => s.kind === "STUN" || s.kind === "FROZEN");
        if (stunned !== this.stunned) {
            this.stunned = stunned;
            this.rest();
        } else if (startupChanged || this.mode === "rest") {
            this.rest();
        }
    }

    reset(
        skillActive: boolean,
        skillStartup = false,
        stage = 0,
        pending?: SpineUnitFrame["pendingAttack"],
    ): void {
        this.attacks = 0;
        this.firstLaunch = null;
        const strike =
            pending && this.bindings && resolveAction(this.bindings, skillActive, pending);
        this.strike = strike && !("variants" in strike) ? strike : undefined;
        this.deferred = undefined;
        this.stage = stage;
        this.skillActive = skillActive;
        this.skillStartup = skillStartup;
        this.moving = false;
        this.stunned = false;
        this.clip = null;
        this.mode = "rest";
        this.rest();
    }

    cue(cue: SpineCue): void {
        if (this.mode === "die") {
            return;
        }
        switch (cue.type) {
            case "DEPLOYED":
                this.play(sequence(this.roles.deploy).loop, "deploy");
                break;
            case "MODE_TRANSITION":
                if (this.bindings) {
                    this.play(transition(this.bindings, cue.mode), "skill");
                }
                break;
            case "ACTION_RELEASED":
                if (this.strike?.endOnRelease) {
                    const { end } = this.strike;
                    this.strike = undefined;
                    if (!this.play(end, "skill")) {
                        this.rest();
                    }
                }
                break;
            case "ACTION_STARTED":
            case "ATTACK_STARTED":
                this.attack(cue);
                break;
            case "ATTACK_BODY_STARTED":
                if (this.strike) {
                    this.attackBody(cue.timeFactor);
                } else if (this.bindings) {
                    // Seeking past the start cue can leave only the body cue to bind this strike.
                    this.attack({ ...cue, type: "ATTACK_STARTED" });
                }
                break;
            case "ACTION_FINISHED":
            case "ACTION_CANCELLED": {
                this.deferred = undefined;
                const end = this.strike?.end;
                this.strike = undefined;
                if (
                    cue.type === "ACTION_FINISHED" &&
                    end &&
                    end !== this.unitMode?.idle &&
                    end !== this.unitMode?.move &&
                    (this.mode === "attack" || this.mode === "rest") &&
                    this.play(end, "skill")
                ) {
                    break;
                }
                if (
                    this.mode === "attack" ||
                    this.mode === "attackBegin" ||
                    this.mode === "actionBegin" ||
                    this.mode === "rest" ||
                    (this.mode === "action" && cue.type === "ACTION_CANCELLED")
                ) {
                    this.rest();
                }
                break;
            }
            case "SKILL_STARTUP_STARTED":
                this.skillStartup = true;
                this.rest();
                break;
            case "SKILL_STARTUP_ENDED":
                if (this.skillStartup) {
                    this.skillStartup = false;
                    this.rest();
                }
                break;
            case "SKILL_ACTIVATED":
                this.activate();
                break;
            case "SKILL_STAGE_STARTED": {
                const skill = this.bindings?.skill;
                this.stage = cue.index;
                if (
                    !this.play(skill?.cast?.[cue.index]?.body, "skill") &&
                    !this.play(skill?.channel?.end, "transition")
                ) {
                    this.rest();
                }
                break;
            }
            case "SKILL_ENDED": {
                const end = this.bindings
                    ? this.stage === 0
                        ? this.bindings.skill?.channel?.end
                        : undefined
                    : this.legacySkill.end;
                this.skillActive = false;
                if (cue.end === "CANCELLED") {
                    this.rest();
                } else if (!this.play(end, "transition") && this.mode === "rest") {
                    this.rest();
                }
                break;
            }
            case "REMOVED":
                break;
        }
    }

    /** Advance on the simulation display clock, not wall-clock RAF delta. */
    advance(seconds: number): void {
        if (this.stunned && this.mode !== "die" && !this.stunClip) {
            return;
        }
        if (this.remaining > seconds) {
            this.actor.advance(seconds);
            this.remaining -= seconds;
            return;
        }
        const consumed = Math.max(0, this.remaining);
        this.actor.advance(consumed);
        this.remaining = 0;
        if ((this.mode === "transition" || this.mode === "actionBegin") && this.deferred) {
            const { factor, elapsed } = this.deferred;
            this.deferred = undefined;
            if (this.play(this.strike?.body, "attack", factor, elapsed)) {
                this.advance(seconds - consumed);
                return;
            }
        }
        // Rounding can leave the last attack pose just short of the execution deadline.
        if (this.mode === "attack" && this.strike?.end && !this.strike.channel) {
            return;
        }
        if (this.mode !== "die" && this.mode !== "startup" && this.mode !== "attackBegin") {
            this.rest();
            this.actor.advance(seconds - consumed);
        }
    }

    die(): boolean {
        return this.play(this.unitMode?.die ?? sequence(this.roles.die).loop, "die");
    }

    deathFinished(): boolean {
        return this.mode === "die" && this.remaining <= 0;
    }

    get attackIndex(): number {
        return Math.max(0, this.attacks - 1);
    }

    launchPose(time: number): "current" | "strike" {
        if (this.mode !== "attack") {
            return "current";
        }
        // Simultaneous shots share one strike pose. Delayed shots leave the moving muzzle.
        this.firstLaunch ??= time;
        return time === this.firstLaunch ? "strike" : "current";
    }

    private activate(): void {
        const started = this.skillStartup;
        this.skillStartup = false;
        this.skillActive = true;
        this.stage = 0;
        const skill = this.bindings?.skill;
        if (!this.bindings) {
            if (started) {
                this.rest();
            } else if (this.legacySkill.via !== "attack") {
                this.play(this.legacySkill.begin ?? this.legacySkill.loop, "skill");
            }
            return;
        }
        if (!started && this.play(this.opening, "skill")) {
            return;
        }
        if (this.play(skill?.cast?.[0]?.body, "skill")) {
            return;
        }
        if (started || skill?.channel || skill?.mode !== undefined) {
            this.rest();
        }
    }

    private attack(cue: Extract<SpineCue, { type: "ATTACK_STARTED" | "ACTION_STARTED" }>): void {
        this.attacks++;
        this.firstLaunch = null;
        this.deferred = undefined;
        this.strike = undefined;
        if (this.skillStartup) {
            return;
        }
        // Control can end and resume between rendered frames. settle() restores the final pose.
        this.stunned = false;
        const skill = this.skillActive ? this.bindings?.skill : undefined;
        if (skill && !skill.attack) {
            if (cue.normalAttack === false && (skill.cast || skill.channel)) {
                return;
            }
            if (this.stage === 0 && skill.channel && skill.mode === undefined) {
                return;
            }
        }
        const binding = this.bindings;
        const attackBinding = binding && resolveAction(binding, this.skillActive, cue);
        const strike =
            attackBinding && "variants" in attackBinding
                ? attackBinding.variants[this.attackIndex % attackBinding.variants.length]
                : attackBinding;
        if (strike) {
            this.strike = strike;
            if (strike.channel) {
                if (!this.play(strike.begin, "attack", cue.timeFactor)) {
                    this.rest();
                }
                return;
            }
            if (cue.type === "ACTION_STARTED") {
                if (this.play(strike.begin, "actionBegin", cue.timeFactor)) {
                    this.deferred = { factor: cue.timeFactor ?? 1, elapsed: 0 };
                } else {
                    this.play(strike.body, "action", cue.timeFactor);
                }
                return;
            }
            if (cue.hasBegin) {
                if (this.mode !== "transition") {
                    this.play(strike.begin, "attackBegin", cue.timeFactor);
                }
                return;
            }
            this.attackBody(cue.timeFactor);
            return;
        }

        if (binding || cue.type === "ACTION_STARTED") {
            return;
        }
        const normal = sequence(
            this.down ? (this.roles.attackDown ?? this.roles.attack) : this.roles.attack,
        );
        const attack =
            this.skillActive && this.legacySkill.loop !== undefined
                ? this.legacySkill.loop
                : (normal.loop ?? normal.begin);
        const duration = attack && this.actor.animationDuration(attack);
        const factor =
            this.attackInterval && duration ? Math.min(1, this.attackInterval / duration) : 1;
        this.play(attack, "attack", factor);
    }

    private attackBody(factor = 1): void {
        if (!this.strike?.body) {
            return;
        }
        if (this.mode === "transition") {
            // Keep the channel ending visible, then join the attack at its actual playhead.
            this.deferred = { factor, elapsed: this.remaining };
        } else if (!this.play(this.strike.body, "attack", factor)) {
            this.rest();
        }
    }

    private get stunClip(): string | undefined {
        return this.unitMode?.stun ?? sequence(this.roles.stun).loop;
    }

    private get idleClip(): string | undefined {
        if (this.bindings) {
            if (this.strike?.channel) {
                return this.strike.body;
            }
            const channel =
                this.skillActive && this.stage === 0 ? this.bindings.skill?.channel : undefined;
            return channel?.body ?? this.unitMode?.idle;
        }
        if (this.skillActive && this.legacySkill.via !== "attack") {
            return (
                this.legacySkill.idle ??
                (this.legacySkill.begin ? this.legacySkill.loop : undefined)
            );
        }
        return undefined;
    }

    private get moveClip(): string | undefined {
        const clip = this.unitMode?.move;
        return clip && this.actor.animationDuration(clip) !== undefined
            ? clip
            : sequence(this.roles.move).loop;
    }

    private rest(): void {
        if (this.skillStartup && !this.stunned) {
            if (this.mode === "startup" || this.play(this.opening, "startup")) {
                return;
            }
        }
        const idle = sequence(this.roles.idle).loop;
        const walking = this.moving && !this.strike?.channel;
        const preferred = this.stunned ? this.stunClip : walking ? this.moveClip : this.idleClip;
        const clip =
            preferred && this.actor.animationDuration(preferred) !== undefined ? preferred : idle;
        if (clip && (this.mode !== "rest" || this.clip !== clip)) {
            this.play(clip, "rest");
        } else {
            this.mode = "rest";
            this.remaining = Infinity;
        }
    }

    private play(clip: string | undefined, mode: Playback, timeFactor = 1, elapsed = 0): boolean {
        if (!clip || timeFactor <= 0) {
            return false;
        }
        const duration = this.actor.animationDuration(clip);
        if (duration === undefined) {
            return false;
        }
        const scale = (this.bindings?.speeds?.[clip] ?? 1) / timeFactor;
        const loop = mode === "rest" && !(clip === this.unitMode?.idle && this.unitMode.idleOnce);
        if (elapsed > 0 && elapsed * scale >= duration) {
            return false;
        }
        if (!this.actor.play(clip, loop, scale, elapsed * scale)) {
            return false;
        }
        this.clip = clip;
        this.mode = mode;
        this.remaining = mode === "rest" ? Infinity : duration / scale - elapsed;
        return true;
    }
}

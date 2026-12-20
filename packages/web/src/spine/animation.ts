import type { UnitView } from "../scene/index.js";
import type { SpineCue, SpineUnitFrame } from "./frame.js";
import type { SpineActor } from "./runtime.js";
import type { SpineAnimation, SpineAnimationSequence, SpineAnimations } from "./resources.js";

function sequence(value: SpineAnimation | undefined): SpineAnimationSequence {
    return typeof value === "string" ? { loop: value } : (value ?? {});
}

type Mode = "rest" | "attack" | "skill" | "startup" | "castBegin" | "cast" | "deploy" | "die";

/** Cosmetic playback, deliberately independent of simulation/action timing internals. */
export class ActorAnimation {
    private clip: string | null = null;
    private mode: Mode = "rest";
    private remaining = 0;
    private skillActive = false;
    private skillStartup = false;
    private moving = false;
    private stunned = false;
    private skill: SpineAnimationSequence = {};
    private down = false;
    private attackInterval: number | null = null;
    private attacks = 0;
    private firstLaunch: number | null = null;

    constructor(
        private readonly actor: SpineActor,
        private readonly roles: SpineAnimations,
    ) {}

    configure(unit: UnitView, frame: SpineUnitFrame | undefined): void {
        this.down = unit.deployDirection === "DOWN";
        this.attackInterval = frame?.attackIntervalSeconds ?? null;
        const slot = frame?.skillSlot;
        this.skill = sequence(
            this.roles.skills === undefined
                ? this.roles.skill
                : slot === null || slot === undefined
                  ? undefined
                  : this.roles.skills[String(slot)],
        );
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
        resume?: { afterStartup: boolean; elapsedSeconds: number },
    ): void {
        this.attacks = 0;
        this.firstLaunch = null;
        this.skillActive = skillActive;
        this.skillStartup = skillStartup;
        this.moving = false;
        this.stunned = false;
        this.clip = null;
        this.mode = "rest";
        if (skillActive && resume && this.loopRole !== "attack") {
            this.activateSkill(resume.afterStartup);
            this.advance(resume.elapsedSeconds);
            return;
        }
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
            case "ATTACK_STARTED":
                this.attack();
                break;
            case "ACTION_CANCELLED":
                if (this.mode === "attack") {
                    this.rest();
                }
                break;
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
                this.activateSkill();
                break;
            case "SKILL_ENDED":
                this.skillActive = false;
                if (this.loopRole === "cast") {
                    if (cue.end === "CANCELLED") {
                        this.rest();
                    }
                } else if (this.skill.end !== undefined) {
                    this.play(this.skill.end, "skill");
                } else if (this.mode === "rest") {
                    this.rest();
                }
                break;
            case "REMOVED":
                break;
        }
    }

    /** Advance on the simulation display clock, not wall-clock RAF delta. */
    advance(seconds: number): void {
        if (this.stunned && this.mode !== "die" && sequence(this.roles.stun).loop === undefined) {
            return;
        }
        while (Number.isFinite(this.remaining) && this.remaining <= seconds) {
            this.actor.advance(this.remaining);
            seconds -= this.remaining;
            this.remaining = 0;
            if (this.mode === "die" || this.mode === "startup") {
                return;
            }
            if (this.mode === "castBegin" && this.play(this.skill.loop, "cast")) {
                continue;
            }
            if (this.mode === "cast" && this.play(this.skill.end, "skill")) {
                continue;
            }
            this.rest();
        }
        this.actor.advance(seconds);
        this.remaining -= seconds;
    }

    die(): boolean {
        return this.play(sequence(this.roles.die).loop, "die");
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

    private get loopRole(): NonNullable<SpineAnimationSequence["loopRole"]> {
        const { begin, loop, idle, via, loopRole } = this.skill;
        if (loopRole !== undefined) {
            return loopRole;
        }
        if (via === "attack" || idle !== undefined || begin === undefined || loop === undefined) {
            return "attack";
        }
        // A marker at zero alone also occurs on sustained channeling poses.
        return this.actor.animationHits?.(loop).some((time) => time > 0) ? "attack" : "sustain";
    }

    private activateSkill(openingPlayed = this.skillStartup): void {
        this.skillStartup = false;
        this.skillActive = true;
        if (this.loopRole === "cast") {
            if (!openingPlayed && this.play(this.skill.begin, "castBegin")) {
                return;
            }
            if (this.play(this.skill.loop, "cast")) {
                return;
            }
        } else if (!openingPlayed) {
            const { via, begin, loop, loopRole, idle } = this.skill;
            if (via === "attack") {
                return;
            }
            const standalone = loopRole === undefined && idle === undefined ? loop : undefined;
            if (this.play(begin ?? standalone, "skill")) {
                return;
            }
        }
        this.rest();
    }

    private attack(): void {
        this.attacks++;
        this.firstLaunch = null;
        if (this.skillStartup) {
            return;
        }
        // Control can end and resume between rendered frames. settle() restores the final pose.
        this.stunned = false;
        if (this.skillActive && this.loopRole !== "attack") {
            return;
        }
        const normal = sequence(
            this.down ? (this.roles.attackDown ?? this.roles.attack) : this.roles.attack,
        );
        const attack =
            this.skillActive && this.skill.loop !== undefined
                ? this.skill.loop
                : (normal.loop ?? normal.begin);
        this.play(attack, "attack", this.attackInterval);
    }

    private rest(): void {
        if (this.skillStartup && !this.stunned) {
            if (this.mode === "startup") {
                return;
            }
            if (this.play(this.skill.begin, "startup")) {
                return;
            }
        }
        const idle = sequence(this.roles.idle).loop;
        const skillIdle =
            this.skillActive && this.skill.via !== "attack"
                ? (this.skill.idle ?? (this.loopRole === "sustain" ? this.skill.loop : undefined))
                : undefined;
        const preferred = this.stunned
            ? (sequence(this.roles.stun).loop ?? idle)
            : this.moving
              ? (sequence(this.roles.move).loop ?? idle)
              : (skillIdle ?? idle);
        const clip =
            preferred !== undefined && this.actor.animationDuration(preferred) !== undefined
                ? preferred
                : idle;
        if (
            clip !== undefined &&
            (this.mode !== "rest" || this.clip !== clip) &&
            this.play(clip, "rest")
        ) {
            return;
        }
        this.mode = "rest";
        this.remaining = Infinity;
    }

    private play(clip: string | undefined, mode: Mode, interval: number | null = null): boolean {
        if (clip === undefined) {
            return false;
        }
        const duration = this.actor.animationDuration(clip);
        if (duration === undefined) {
            return false;
        }
        const scale = interval !== null && interval > 0 ? Math.max(1, duration / interval) : 1;
        if (!this.actor.play(clip, mode === "rest", scale)) {
            return false;
        }
        this.clip = clip;
        this.mode = mode;
        this.remaining = mode === "rest" ? Infinity : duration / scale;
        return true;
    }
}

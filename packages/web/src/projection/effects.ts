import { ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { hasAction, type ExecutionRef } from "arkbattle/core/unit/capability/action/index.js";
import { hasFacing } from "arkbattle/core/unit/capability/facing/index.js";
import { hasSkill, type ActivationRef } from "arkbattle/core/unit/capability/skill/index.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { ActionStart, Impact } from "arkbattle/content/common/actions/event.js";
import type { BoardPresentation } from "../presentation/board.js";
import type { SkillPose } from "../presentation/bindings.js";
import {
    abilityEffects,
    type BoundEffect,
    type CastEffect,
    type HitEffect,
    type ResolveEffects,
} from "../presentation/effects.js";
import type { UnitAnchor, UnitSnapshot } from "../scene/index.js";
import { facing, resolveMode } from "./bindings.js";
import type { ActionContext } from "./events.js";

class Cast {
    readonly sustained: number[] = [];
    private readonly targets = new Map<Impact["target"], number>();

    constructor(
        readonly effects: readonly CastEffect[],
        readonly hit: readonly HitEffect[] | undefined,
        readonly healing: readonly HitEffect[] | undefined,
        readonly combat?: readonly (readonly HitEffect[])[],
        public released = false,
        private nextTrigger = 0,
    ) {}

    release(triggerIndex: number) {
        this.released = true;
        this.nextTrigger = triggerIndex;
        this.targets.clear();
    }

    // OUTPUT can follow a RELEASE without another release event.
    nextHit(target: Impact["target"]) {
        const index = this.targets.get(target) ?? this.nextTrigger;
        this.targets.set(target, index + 1);
        return index;
    }
}

function matchesSlot({ slot }: CastEffect, unit: UnitAnchor): boolean {
    if (!slot) {
        return true;
    }
    const { deployDirection, horizontalFacing } = unit;
    switch (slot.source) {
        case "HORIZONTAL":
            return (
                slot.facing ===
                (horizontalFacing ?? (deployDirection === "LEFT" ? "LEFT" : "RIGHT"))
            );
        case "VERTICAL":
            return slot.facing === (deployDirection === "UP" ? "UP" : "DOWN");
        case "DEPLOYMENT":
            return slot.facing === (deployDirection ?? horizontalFacing ?? "RIGHT");
    }
}

export class EffectProjection {
    private actions = new WeakMap<ExecutionRef, Cast>();
    private openings = new WeakMap<ExecutionRef | ActivationRef, number[]>();

    constructor(
        private readonly view: BoardPresentation,
        private readonly resolve: ResolveEffects,
    ) {}

    reset(): void {
        this.actions = new WeakMap();
        this.openings = new WeakMap();
    }

    private burst(effect: BoundEffect, target: UnitAnchor, source?: Unit): number {
        const mount = effect.mount;
        const flip = mount?.rotate === "FLIP_TWO_SIDE" || mount?.followScaleSign;
        return this.view.emit({
            source: "prefab",
            key: effect.prefab,
            target,
            position: target.position,
            mount:
                flip && source && hasFacing(source)
                    ? { ...mount, flipFrom: source.facing.direction }
                    : (mount ?? "root"),
        });
    }

    lifecycle(event: "start" | "dead", target: UnitAnchor): void {
        const effect = target.definitionId ? this.resolve(target.definitionId)?.[event] : undefined;
        if (effect) {
            this.burst(effect, target);
        } else if (event === "dead" && effect === undefined && target.role === "ENEMY") {
            this.view.emit({
                source: "deaths",
                key: target.role,
                target,
                position: target.position,
                mount: "root",
            });
        }
    }

    private emit(
        effects: readonly CastEffect[],
        event: CastEffect["startEvent"],
        target: UnitAnchor,
        owner?: ExecutionRef | ActivationRef,
    ) {
        const sequences: number[] = [];
        for (const effect of effects) {
            if (effect.oneshot && effect.startEvent === event && matchesSlot(effect, target)) {
                sequences.push(this.burst(effect, target));
            }
        }
        if (owner && sequences.length) {
            this.openings.set(owner, sequences);
        }
    }

    cancel(owner: ExecutionRef | ActivationRef): void {
        for (const sequence of this.openings.get(owner) ?? []) {
            this.view.stopBurst(sequence);
        }
        this.openings.delete(owner);
    }

    end(execution: ExecutionRef, cancelled: boolean): void {
        if (cancelled) {
            this.cancel(execution);
        }
        for (const sequence of this.actions.get(execution)?.sustained ?? []) {
            this.view.stopBurst(sequence);
        }
        this.actions.delete(execution);
    }

    start(
        start: ActionStart & { readonly normalAttack?: boolean },
        override: string | null,
        context: ActionContext,
    ): void {
        const { unit, active, restoring, released = false } = context;
        const table = this.resolve(unit.definition.id);
        if (!table) {
            return;
        }
        const target = context.target();
        const skillId = hasSkill(unit) ? unit.skill.definition.id : undefined;
        const skill = skillId ? table.skills?.[skillId] : undefined;
        const pose = facing<SkillPose>(skill?.pose, target.deployDirection ?? null);
        const mode = table.modes?.[resolveMode(table.default, pose, active, override)];
        const { execution, actionId, variant, normalAttack } = start;
        const usingSkill = active || variant === skillId;
        const selected =
            (variant ? mode?.variants?.[variant] : undefined) ??
            mode?.actions?.[actionId] ??
            skill?.actions?.[actionId] ??
            (variant ? skill?.variants?.[variant] : undefined) ??
            (usingSkill ? skill?.attack : undefined);
        const ability = abilityEffects(selected ?? (normalAttack ? mode?.attack : undefined));
        const cast = active && normalAttack === false && !ability ? skill : undefined;
        const effects =
            ability?.cast ??
            cast?.cast?.filter((effect) => effect.startEvent === "ON_SPELL_ON") ??
            [];
        const hit = ability?.hit ?? cast?.hit;
        const heal = abilityEffects(mode?.variants?.HEAL);
        const healing =
            (usingSkill ? skill?.healing : undefined) ?? (heal ? (heal.hit ?? []) : undefined);
        const combat = !selected && normalAttack ? mode?.combat : undefined;
        if (!effects.length && !hit && !healing && !combat) {
            return;
        }
        this.actions.set(
            execution,
            new Cast(effects, hit, healing, combat, released, context.nextTrigger),
        );
        if (!restoring) {
            this.emit(effects, "ON_CAST_START", target, execution);
        }
    }

    release(execution: ExecutionRef, triggerIndex: number, target: UnitAnchor): void {
        this.openings.delete(execution);
        const cast = this.actions.get(execution);
        if (cast) {
            cast.release(triggerIndex);
            this.emit(cast.effects, "ON_SPELL_ON", target);
        }
    }

    impact(
        { execution, actionId, target }: Impact,
        healing: boolean,
        unit: Unit,
        active: boolean,
        at: UnitAnchor,
        tick: number,
    ): void {
        let cast = this.actions.get(execution);
        if (!cast) {
            const skill = hasSkill(unit)
                ? this.resolve(unit.definition.id)?.skills?.[unit.skill.definition.id]
                : undefined;
            const hit =
                abilityEffects(skill?.actions?.[actionId])?.hit ??
                (active ? skill?.hit : undefined);
            const restore = active ? skill?.healing : undefined;
            if (!hit && !restore) {
                return;
            }
            cast = new Cast([], hit, restore);
            this.actions.set(execution, cast);
        }
        const { combat } = cast;
        const effects = healing
            ? (cast.healing ?? cast.hit)
            : combat
              ? combat[(tick + unit.ref.id) % combat.length]
              : cast.hit;
        if (!effects) {
            return;
        }
        const index = cast.nextHit(target);
        for (const effect of effects) {
            if (effect.onlyOnce && index > 0) {
                continue;
            }
            if (effect.group !== undefined && effect.group !== index) {
                continue;
            }
            const sequence = this.burst(effect, at, unit);
            if (!effect.oneshot) {
                cast.sustained.push(sequence);
            }
        }
    }

    activate(activation: ActivationRef, id: string, skillId: string, target: UnitAnchor): void {
        const effects = this.resolve(id)?.skills?.[skillId]?.cast;
        if (effects) {
            this.emit(effects, "ON_CAST_START", target, activation);
        }
    }

    synchronize(unit: Unit, snapshot: UnitSnapshot): void {
        const { key, definitionId } = snapshot;
        if (hasSkill(unit) && unit.skill.activation) {
            const skill = this.resolve(definitionId)?.skills?.[unit.skill.definition.id];
            const { startedAtTick } = unit.skill.activation;
            const slot = `skill:${startedAtTick}`;
            skill?.cast?.forEach((effect, i) => {
                if (
                    !effect.oneshot &&
                    effect.startEvent === "ON_CAST_START" &&
                    matchesSlot(effect, snapshot)
                ) {
                    this.view.attach(
                        key,
                        `${slot}:cast:${i}`,
                        effect,
                        startedAtTick / TICKS_PER_SECOND,
                    );
                }
            });
            skill?.sustained?.forEach((effect, i) => {
                this.view.attach(key, `${slot}:buff:${i}`, effect);
            });
        }
        if (!hasAction(unit)) {
            return;
        }
        for (const { execution } of unit.action.actions.values()) {
            if (execution?.lifecycle !== "ACTIVE") {
                continue;
            }
            const cast = this.actions.get(ref(execution));
            cast?.effects.forEach((effect, i) => {
                if (
                    !effect.oneshot &&
                    (effect.startEvent === "ON_CAST_START" || cast.released) &&
                    matchesSlot(effect, snapshot)
                ) {
                    this.view.attach(
                        key,
                        `action:${execution.id}:${i}`,
                        effect,
                        effect.startEvent === "ON_CAST_START"
                            ? execution.startedAtTick / TICKS_PER_SECOND
                            : undefined,
                    );
                }
            });
        }
    }
}

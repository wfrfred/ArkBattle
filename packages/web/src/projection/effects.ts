import { ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { hasAction, type ExecutionRef } from "arkbattle/core/unit/capability/action/index.js";
import { hasSkill, type ActivationRef } from "arkbattle/core/unit/capability/skill/index.js";
import type { Unit } from "arkbattle/core/unit/index.js";
import type { ActionStart } from "arkbattle/content/common/actions/event.js";
import type { BoardPresentation } from "../presentation/board.js";
import type { SkillPose } from "../presentation/bindings.js";
import type { BoundEffect, CastEffect, ResolveEffects } from "../presentation/effects.js";
import type { UnitAnchor, UnitSnapshot } from "../scene/index.js";
import { facing, resolveMode } from "./bindings.js";
import type { ActionContext } from "./events.js";

interface Cast {
    readonly effects: readonly CastEffect[];
    released: boolean;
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

    private burst(effect: BoundEffect, target: UnitAnchor): number {
        return this.view.emit({
            source: "prefab",
            key: effect.prefab,
            target,
            position: target.position,
            mount: effect.mount ?? "root",
        });
    }

    lifecycle(event: "start" | "dead", target: UnitAnchor): void {
        const effect = target.definitionId && this.resolve(target.definitionId)?.[event];
        if (effect) {
            this.burst(effect, target);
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
        const skill = hasSkill(unit) ? table.skills?.[unit.skill.definition.id] : undefined;
        const pose = facing<SkillPose>(skill?.pose, target.deployDirection ?? null);
        const mode = table.modes?.[resolveMode(table.default, pose, active, override)];
        const { execution, actionId, variant, normalAttack } = start;
        const effects =
            (variant ? mode?.variants?.[variant] : undefined) ??
            mode?.actions?.[actionId] ??
            (active ? skill?.attack : undefined) ??
            (active && normalAttack === false
                ? skill?.cast?.filter((effect) => effect.startEvent === "ON_SPELL_ON")
                : undefined) ??
            (normalAttack ? mode?.attack : undefined);
        if (!effects?.length) {
            return;
        }
        this.actions.set(execution, { effects, released });
        if (!restoring) {
            this.emit(effects, "ON_CAST_START", target, execution);
        }
    }

    release(execution: ExecutionRef, target: UnitAnchor): void {
        this.openings.delete(execution);
        const cast = this.actions.get(execution);
        if (cast) {
            cast.released = true;
            this.emit(cast.effects, "ON_SPELL_ON", target);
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

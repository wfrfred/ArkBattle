import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { secondsToTicks, TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all, ref, type Unit } from "arkbattle/core/unit/index.js";
import {
    hasAction,
    type ActionCapability,
    type Execution,
} from "arkbattle/core/unit/capability/action/index.js";
import { hasLocomotion, isMoving } from "arkbattle/core/unit/capability/locomotion/index.js";
import { hasSkill, startupExecution } from "arkbattle/core/unit/capability/skill/index.js";
import { currentAttack } from "arkbattle/content/common/actions/attack.js";
import { currentSkillStage } from "arkbattle/content/common/actions/event.js";
import type { BoardPresentation } from "../presentation/board.js";
import type { ResolveAnimation } from "../presentation/model.js";
import type { ResolveEffects } from "../presentation/effects.js";
import type { BoardSnapshot, UnitSnapshot } from "../scene/index.js";
import { projectSnapshot, unitKeyForId, type UnitLabelResolver } from "./battle.js";
import { projectEvents, startAction } from "./events.js";
import type { ContentPresentation, PresentationModule } from "./presentations.js";
import { UnitPlayback } from "./unit-playback.js";
import { EffectProjection } from "./effects.js";

export interface ProjectionOptions {
    readonly resolveLabel?: UnitLabelResolver;
    readonly resolveSkillSlot?: (definitionId: string, skillId: string) => number | null;
    readonly resolveAnimation?: ResolveAnimation;
    readonly resolveEffects?: ResolveEffects;
    readonly content?: ContentPresentation;
}

function latestAction(unit: Unit & ActionCapability): Execution | undefined {
    const startup = hasSkill(unit) ? startupExecution(unit) : null;
    let latest: Execution | undefined;
    for (const { execution } of unit.action.actions.values()) {
        if (
            execution?.lifecycle === "ACTIVE" &&
            execution !== startup &&
            (!latest || execution.id > latest.id)
        ) {
            latest = execution;
        }
    }
    return latest;
}

function restoreAction(
    battle: BattleState,
    unit: Unit & ActionCapability,
    track: UnitPlayback | undefined,
    snapshot: UnitSnapshot,
    module?: PresentationModule,
    effects?: EffectProjection,
) {
    const startup = hasSkill(unit) && startupExecution(unit);
    if (startup) {
        track?.startup(ref(startup), startup.startedAtTick / TICKS_PER_SECOND);
    }
    const attack = currentAttack(unit);
    const current = attack ?? latestAction(unit);
    if (!current) {
        return;
    }
    const execution = ref(current);
    const { definition } = unit.action.actions.getByExecution(execution)!;
    const clock = attack?.state.clock;
    const timing = clock?.timing;
    const start = {
        execution,
        actionId: definition.id,
        variant: attack?.state.round.variant ?? null,
        timeFactor: timing?.timeFactor ?? 1,
        ...(timing && {
            normalAttack: definition.normalAttack,
            beginUntilTick: timing.beginUntilTick,
        }),
    };
    const released =
        clock?.timing.schedule?.some(
            (trigger, index) => index < clock.nextTrigger && trigger.type === "RELEASE",
        ) ?? false;
    if (released && module?.endOnRelease?.(start)) {
        return;
    }
    startAction(
        battle,
        track,
        start,
        module,
        {
            unit,
            active: hasSkill(unit) && unit.skill.activation !== null,
            startedAtSeconds: current.startedAtTick / TICKS_PER_SECOND,
            restoring: true,
            released,
            nextTrigger: clock?.nextTrigger ?? 0,
            target: () => snapshot,
        },
        effects,
    );
}

function synchronize(
    battle: BattleState,
    unit: Unit,
    snapshot: UnitSnapshot,
    track: UnitPlayback,
    module?: PresentationModule,
): void {
    const active = hasSkill(unit) ? unit.skill.activation : null;
    const duration = active?.duration;
    const end = active ? module?.skillEndsAtTick?.(battle, unit) : undefined;
    const deadline =
        end === undefined ? (duration?.type === "TIME" ? duration.endsAtTick : null) : end;
    track.synchronize({
        active: !!active,
        mode: module?.mode?.(battle, unit) ?? null,
        startup: snapshot.skill?.startup ?? false,
        moving: hasLocomotion(unit) && isMoving(battle, unit),
        frozen: snapshot.statuses.some((status) => status.kind === "FROZEN"),
        stunned: snapshot.statuses.some((status) => status.kind === "STUN"),
        ...(active &&
            currentSkillStage(active) === 0 && {
                channel: {
                    activation: track.activation(ref(active)),
                    startedAtSeconds: active.startedAtTick / TICKS_PER_SECOND,
                    endsAtSeconds: deadline === null ? null : deadline / TICKS_PER_SECOND,
                },
            }),
    });
}

export class BattleProjection {
    private readonly hudStarts = new WeakMap<Ref<Unit>, number>();
    private readonly tracks = new Map<string, UnitPlayback>();
    private readonly effects: EffectProjection | undefined;
    private eventCount = 0;

    constructor(
        initial: BattleState,
        private readonly view: BoardPresentation,
        private readonly options: ProjectionOptions = {},
    ) {
        if (options.resolveEffects) {
            this.effects = new EffectProjection(view, options.resolveEffects);
        }
        this.reset(initial);
    }

    snapshot(
        state: BattleState,
        resolveLabel: UnitLabelResolver = this.options.resolveLabel ?? ((id) => id),
    ): BoardSnapshot {
        return projectSnapshot(state, resolveLabel, this.options.content, this.hudStarts);
    }

    reset(state: BattleState): void {
        for (const track of this.tracks.values()) {
            track.dispose();
        }
        this.tracks.clear();
        this.effects?.reset();
        this.eventCount = state.events.length;
        const snapshot = this.snapshot(state);
        const time = state.tick / TICKS_PER_SECOND;
        this.view.reset(snapshot, time);
        this.project(state, time);
    }

    ingest(state: BattleState): void {
        const tick = this.view.snapshot.tick;
        const sameTick = state.tick === tick;
        if (sameTick && state.events.length <= this.eventCount) {
            return;
        }
        if (!sameTick && state.tick !== tick + 1) {
            throw new RangeError("Use reset to move across nonconsecutive battle ticks");
        }
        // Opening deployments append events before the first simulation step.
        const events = sameTick ? state.events.slice(this.eventCount) : state.events;
        this.eventCount = state.events.length;
        for (const event of events) {
            if (event.type !== "UNIT_ENTERED") {
                continue;
            }
            const unit = event.unit.get(state);
            const hud =
                unit && this.options.content?.modules?.get(unit.definition.id)?.giantBossHud;
            if (hud) {
                this.hudStarts.set(event.unit, event.tick + secondsToTicks(hud.delaySeconds));
            }
        }
        const previous = this.view.snapshot;
        this.view.begin(this.snapshot(state), state.tick / TICKS_PER_SECOND);
        this.project(state, tick / TICKS_PER_SECOND, { previous, events });
    }

    private project(
        battle: BattleState,
        time: number,
        update?: { previous: BoardSnapshot; events: BattleState["events"] },
    ): void {
        const units = new Map(all(battle).map((unit) => [unitKeyForId(unit.ref.id), unit]));
        const visible = new Map(
            this.view.snapshot.units.filter((unit) => unit.present).map((unit) => [unit.key, unit]),
        );
        const content = this.options.content;
        for (const track of this.tracks.values()) {
            track.time = time;
        }
        const ensure = (key: string) => {
            const snapshot = visible.get(key);
            const unit = units.get(key);
            if (!snapshot || !unit) {
                return;
            }
            const form = content?.modules?.get(snapshot.definitionId);
            const track = this.bind(unit, snapshot, time);
            if (!update && (track || this.effects) && hasAction(unit)) {
                restoreAction(battle, unit, track, snapshot, form, this.effects);
            }
        };
        for (const key of visible.keys()) {
            ensure(key);
        }
        if (update) {
            projectEvents(
                battle,
                update.events,
                this.view,
                update.previous,
                this.tracks,
                ensure,
                content,
                this.effects,
            );
        }
        if (this.effects) {
            for (const [key, snapshot] of visible) {
                const unit = units.get(key);
                if (unit) {
                    this.effects.synchronize(unit, snapshot);
                }
            }
        }
        for (const [key, track] of this.tracks) {
            const snapshot = visible.get(key);
            const unit = units.get(key);
            if (snapshot && unit) {
                synchronize(
                    battle,
                    unit,
                    snapshot,
                    track,
                    content?.modules?.get(snapshot.definitionId),
                );
            } else {
                track.dispose();
                this.view.remove(key);
                this.tracks.delete(key);
            }
        }
        this.view.settle();
    }

    private bind(unit: Unit, snapshot: UnitSnapshot, time: number): UnitPlayback | undefined {
        const { resolveAnimation, resolveSkillSlot } = this.options;
        if (!resolveAnimation) {
            return;
        }
        const { key, definitionId, deployDirection } = snapshot;
        const skill = hasSkill(unit) ? unit.skill.definition : null;
        const skillId = skill?.id ?? null;
        const current = this.tracks.get(key);
        if (current) {
            if (
                current.unit.definitionId === definitionId &&
                current.unit.deployDirection === deployDirection &&
                current.skillId === skillId
            ) {
                return current;
            }
            current.dispose();
            this.view.remove(key);
            this.tracks.delete(key);
        }
        const slot = skillId && resolveSkillSlot ? resolveSkillSlot(definitionId, skillId) : null;
        const model = resolveAnimation(definitionId, deployDirection, slot);
        if (!model) {
            return;
        }
        const track = new UnitPlayback(
            this.view,
            { key, definitionId, deployDirection },
            skillId,
            skill?.activation?.startup != null,
            time,
        );
        this.tracks.set(key, track);
        if (model instanceof Promise) {
            void model.then(
                (resource) => {
                    if (this.tracks.get(key) !== track) {
                        return;
                    }
                    if (resource) {
                        track.bind(resource);
                    } else {
                        track.dispose();
                    }
                },
                () => track.dispose(),
            );
        } else {
            track.bind(model);
        }
        return track;
    }
}

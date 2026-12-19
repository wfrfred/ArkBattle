import { assertNonnegativeSafeInteger, assertSafeInteger } from "../../../common/assert.js";
import { replace as replaceUnits, update } from "../../operations.js";
import { ref, type Ref } from "../../../common/ref.js";
import { emitCoreEvent } from "../../../battle/event.js";
import type { State as BattleState, Result } from "../../../battle/state.js";
import { end } from "../../../lifetime/index.js";
import { register } from "../../../lifetime/operations.js";
import * as units from "../../query.js";
import type { Unit } from "../../unit.js";
import { setHook, type EnteredHook } from "../../hook.js";
import * as contribution from "../../../common/contribution.js";
import { hasVitality } from "../vitality/capability.js";
import { isAlive } from "../vitality/query.js";
import { hasAction } from "../action/capability.js";
import type { Action } from "../action/action.js";
import type { End as ActionEnd } from "../action/definition.js";
import type { Execution, ExecutionRef } from "../action/execution.js";
import { canStart, start } from "../action/operations.js";
import { released, type ReleasedHook } from "../action/release.js";
import { receiving, type ReceivingHook } from "../../../battle/resource/hp/decrease.js";
import { hasSkill, type Skill as SkillCapability } from "./capability.js";
import {
    create as createActivation,
    type Activation,
    type ActivationRef,
    type Definition as ActivationDefinition,
    type Parameters as ActivationParameters,
    type Resume as ActivationResume,
    type Operation,
} from "./activation.js";
import type { Definition as DurationDefinition, State as DurationState } from "./duration.js";
import { dispatch, activationStarted, spPaid, activationEnded } from "./hook.js";
import type { Skill } from "./skill.js";
import type { Definition as SkillDefinition } from "./definition.js";
import * as sp from "./sp.js";
import { resolveCapacity as resolveAmmoCapacity } from "./ammo.js";
import { allows } from "../../../restriction.js";
import { replaceIn } from "../../../common/object.js";

const hitRecovery: ReceivingHook = {
    id: "@skill/hit-recovery",
    priority: 10000,
    accepts: (_battle, context, current) =>
        context.type === "DAMAGE" &&
        current.type !== "CANCELLED" &&
        current.amount > 0 &&
        context.request.nature !== "LOSS" &&
        context.request.hitRecovery,
    invoke: (battle, { request }, current) => {
        const target = request.target.get(battle);

        return {
            state:
                target !== undefined && hasSkill(target)
                    ? sp.recover(battle, units.ref(target), "HIT", null).state
                    : battle,
            value: current,
        };
    },
};

const actionRecovery: ReleasedHook = {
    id: "@skill/action-recovery",
    priority: 0,
    invoke: (battle, { source }) => {
        const unit = source.get(battle);

        return {
            state:
                unit !== undefined && hasSkill(unit)
                    ? sp.recover(battle, units.ref(unit), "ACTION", null).state
                    : battle,
            value: undefined,
        };
    },
};

export function setState<S extends object>(
    battle: BattleState,
    reference: Ref<Skill<S>>,
    state: NoInfer<S>,
): BattleState {
    const unit = reference.host.get(battle);
    if (unit === undefined) {
        throw new RangeError(`unknown unit: ${reference.host.id}`);
    }
    if (unit.skill.ref !== reference) {
        throw new RangeError(`unknown skill on unit: ${reference.host.id}`);
    }

    return state === unit.skill.state
        ? battle
        : replaceUnits(battle, [replaceIn(unit, ["skill", "state"], state)]);
}

export function setActivationState<A extends object>(
    battle: BattleState,
    reference: Ref<Activation<A>>,
    state: NoInfer<A>,
): BattleState {
    const unit = reference.host.get(battle);
    if (unit === undefined) {
        throw new RangeError(`unknown unit: ${reference.host.id}`);
    }

    const self = reference.get(battle);
    if (self === undefined) {
        throw new RangeError("unknown skill activation");
    }

    return state === self.state
        ? battle
        : replaceUnits(battle, [replaceIn(unit, ["skill", "activation"], { ...self, state })]);
}

function startupAction(unit: Unit & SkillCapability): Action | null {
    const id = unit.skill.definition.activation?.startup;
    if (id === undefined || id === null || !hasAction(unit)) {
        return null;
    }

    return unit.action.actions.get(id)!;
}

export function startupExecution(unit: Unit & SkillCapability): Execution | null {
    return startupAction(unit)?.execution ?? null;
}

function activationCandidate<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    parameters: ActivationParameters | null,
    completing: ExecutionRef | null = null,
) {
    if (parameters !== null) {
        assertNonnegativeSafeInteger(parameters.requirement, "skill activation SP requirement");
        assertNonnegativeSafeInteger(parameters.cost, "skill activation SP cost");
    }

    const source = reference.host;
    const unit = source.get(battle);
    if (unit?.lifecycle !== "ACTIVE" || (hasVitality(unit) && !isAlive(unit))) {
        return null;
    }

    const self = reference.get(battle);
    if (self === undefined) {
        return null;
    }

    const definition = self.definition.activation as ActivationDefinition<S, A> | null;
    if (definition === null) {
        return null;
    }
    if (self.activation !== null) {
        return null;
    }

    const startup = startupExecution(unit);
    if (completing === null ? startup !== null : startup?.ref !== completing) {
        return null;
    }
    if (definition.trigger === "PASSIVE" && unit.skill.activated) {
        return null;
    }

    const { requirement, cost } = parameters ?? definition;
    const previousSp = self.sp;
    if ((previousSp?.value ?? 0) < requirement || (previousSp?.value ?? 0) < cost) {
        return null;
    }
    if (
        !allows(battle, { self: unit }, unit.skill.activationRestrictions, (restriction) =>
            definition.ignoreRestrictions.includes(restriction),
        ) ||
        !(definition.accepts?.(battle, source, self) ?? true)
    ) {
        return null;
    }

    return { source, unit, self, definition, previousSp, cost };
}

export function canActivate<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    parameters: ActivationParameters | null,
): boolean {
    const candidate = activationCandidate(battle, reference, parameters);
    if (candidate === null) {
        return false;
    }

    const action = startupAction(candidate.unit);

    return action === null || canStart(battle, ref(action));
}

export function request<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
): Result<boolean> {
    const candidate = activationCandidate(battle, reference, null);
    if (candidate === null) {
        return { state: battle, value: false };
    }

    const action = startupAction(candidate.unit);
    const result =
        action === null
            ? commitActivation(battle, reference, candidate)
            : start(battle, ref(action));

    return { state: result.state, value: result.value !== null };
}

export function completeStartup<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    execution: ExecutionRef,
    end: ActionEnd,
): Result<Ref<Activation<A>> | null> {
    if (
        end.type !== "FINISHED" ||
        execution.host !== (reference.host as Ref<Unit>) ||
        execution.get(battle)?.lifecycle !== "ENDING"
    ) {
        return { state: battle, value: null };
    }

    const candidate = activationCandidate(battle, reference, null, execution);

    return candidate === null
        ? { state: battle, value: null }
        : commitActivation(battle, reference, candidate);
}

export function activate<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    parameters: ActivationParameters | null,
): Result<Ref<Activation<A>> | null> {
    const candidate = activationCandidate(battle, reference, parameters);

    return candidate === null
        ? { state: battle, value: null }
        : commitActivation(battle, reference, candidate);
}

export function resume<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    { elapsedTicks, remainingTicks, state }: ActivationResume<NoInfer<A>>,
): Result<Ref<Activation<A>> | null> {
    assertNonnegativeSafeInteger(elapsedTicks, "elapsed skill ticks");
    assertNonnegativeSafeInteger(remainingTicks, "remaining skill ticks");
    const source = reference.host;
    const unit = source.get(battle);
    const self = reference.get(battle);
    if (
        remainingTicks === 0 ||
        unit?.lifecycle !== "ACTIVE" ||
        self?.activation !== null ||
        startupExecution(unit) !== null
    ) {
        return { state: battle, value: null };
    }

    const definition = self.definition.activation as ActivationDefinition<S, A> | null;
    if (definition === null) {
        return { state: battle, value: null };
    }

    const active = createActivation(
        source,
        battle.tick - elapsedTicks,
        { type: "TIME", endsAtTick: battle.tick + remainingTicks },
        state,
    );
    battle = publishActivation(battle, unit, active, self.sp);

    return {
        state: definition.onResume?.(battle, source, active, reference) ?? battle,
        value: ref(active),
    };
}

function publishActivation(
    battle: BattleState,
    unit: Unit & SkillCapability,
    active: Activation,
    nextSp: sp.State | null,
): BattleState {
    battle = replaceUnits(battle, [
        { ...unit, skill: { ...unit.skill, sp: nextSp, activated: true, activation: active } },
    ]);

    return register(battle, ref(active), [active.ref.host]);
}

function commitActivation<S extends object, A extends object>(
    battle: BattleState,
    reference: Ref<Skill<S, A>>,
    candidate: NonNullable<ReturnType<typeof activationCandidate<S, A>>>,
): Result<Ref<Activation<A>> | null> {
    const { source, unit, self, definition, previousSp, cost } = candidate;
    const initialized = definition.initialize(battle, source, self);
    const duration = initialDuration(battle, unit, initialized.duration);
    const active = createActivation(source, battle.tick, duration, initialized.state);

    const paidSp = previousSp === null ? null : { ...previousSp, value: previousSp.value - cost };
    battle = publishActivation(battle, unit, active, paidSp);
    const activatedRef = ref(active);
    battle = emitCoreEvent(battle, {
        type: "SKILL_ACTIVATED",
        activation: activatedRef,
        skillId: self.definition.id,
        position: unit.position,
    });
    battle = dispatch(battle, source, activationStarted, {
        ref: activatedRef,
    });

    if (previousSp !== null) {
        battle = dispatch(battle, source, spPaid, {
            amount: cost,
            previous: previousSp.value,
            current: previousSp.value - cost,
        });
    }

    const current = activatedRef.get(battle);
    const currentUnit = source.get(battle);
    if (
        currentUnit?.lifecycle === "ACTIVE" &&
        (!hasVitality(currentUnit) || isAlive(currentUnit)) &&
        current?.lifecycle === "ACTIVE" &&
        definition.onStart !== undefined
    ) {
        battle = definition.onStart(battle, source, current, reference);
    }

    const after = activatedRef.get(battle);
    if (
        after?.lifecycle === "ACTIVE" &&
        after.duration.type === "TIME" &&
        after.duration.endsAtTick <= battle.tick
    ) {
        battle = finish(battle, activatedRef);
    }

    return { state: battle, value: activatedRef };
}

export const config: Activation["config"] = {
    end: {
        prepare(battle, reference, initial) {
            const host = reference.host.get(battle)!;

            return replaceUnits(battle, [
                replaceIn(host, ["skill", "activation"], {
                    ...initial,
                    lifecycle: "ENDING",
                }),
            ]);
        },
        finalize(battle, reference, _initial, ending) {
            const source = reference.host;
            const unit = source.get(battle)!;
            const active = unit.skill.activation!;
            const definition = unit.skill.definition.activation as ActivationDefinition;
            battle = definition.onEnd?.(battle, source, active, ref(unit.skill), ending) ?? battle;

            const host = source.get(battle)!;
            battle = replaceUnits(battle, [replaceIn(host, ["skill", "activation"], null)]);
            battle = emitCoreEvent(battle, {
                type: "SKILL_ENDED",
                activation: reference,
                skillId: unit.skill.definition.id,
                position: host.position,
                end: ending.type,
            });

            return dispatch(battle, source, activationEnded, {
                ref: reference,
                end: ending,
            });
        },
        dependencyEnd: { type: "CANCELLED", reason: "DEPENDENCY" },
    },
};

export function finish(battle: BattleState, reference: ActivationRef): BattleState {
    return end(battle, reference, { type: "FINISHED" });
}

export function cancel(
    battle: BattleState,
    reference: ActivationRef,
    reason = "CANCELLED",
): BattleState {
    return end(battle, reference, { type: "CANCELLED", reason });
}

export function operate(
    battle: BattleState,
    reference: ActivationRef,
    operation: Operation,
): Result<boolean> {
    const unit = reference.host.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return { state: battle, value: false };
    }

    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE") {
        return { state: battle, value: false };
    }

    const definition = unit.skill.definition.activation as ActivationDefinition;
    const handler = definition.operations?.[operation];
    if (handler === undefined) {
        return { state: battle, value: false };
    }

    if (!allows(battle, { self: unit, operation }, unit.skill.operationRestrictions)) {
        return { state: battle, value: false };
    }

    return {
        state: handler(battle, reference.host, self, ref(unit.skill)),
        value: true,
    };
}

export function advance(battle: BattleState, host: Ref<Unit & SkillCapability>): BattleState {
    battle = sp.advance(battle, host);
    let unit = host.get(battle);
    if (unit?.lifecycle === "ACTIVE") {
        const definition = unit.skill.definition as SkillDefinition;
        battle = definition.onTick?.(battle, host, unit.skill) ?? battle;
    }

    unit = host.get(battle);

    if (unit?.lifecycle === "ACTIVE" && unit.skill.activation?.lifecycle === "ACTIVE") {
        const active = unit.skill.activation;
        if (active.duration.type === "TIME" && active.duration.endsAtTick <= battle.tick) {
            battle = finish(battle, ref(active));
        } else {
            const definition = unit.skill.definition.activation as ActivationDefinition;
            battle = definition.onTick?.(battle, host, active, ref(unit.skill)) ?? battle;
        }
    }

    const current = host.get(battle);
    const trigger = current?.skill.definition.activation?.trigger;
    if (
        current?.lifecycle === "ACTIVE" &&
        current.skill.activation === null &&
        (trigger === "AUTO" || trigger === "PASSIVE")
    ) {
        battle = request(battle, ref(current.skill)).state;
    }

    return battle;
}

export const entered: EnteredHook = {
    id: "@skill/enter",
    priority: 0,
    invoke: (battle, self) => {
        const host = units.ref(self as Unit & SkillCapability);
        let unit = host.get(battle)!;
        const definition = unit.skill.definition as SkillDefinition;
        if (hasVitality(unit) && definition.sp?.recovery.type === "HIT") {
            battle = update(battle, units.ref(unit), setHook(receiving, hitRecovery));
        } else if (hasAction(unit) && definition.sp?.recovery.type === "ACTION") {
            battle = update(battle, units.ref(unit), setHook(released, actionRecovery));
        }

        unit = host.get(battle)!;
        battle = definition.onEnter?.(battle, host, unit.skill) ?? battle;

        const current = host.get(battle);
        if (
            current?.lifecycle === "ACTIVE" &&
            current.skill.definition.activation?.trigger === "PASSIVE"
        ) {
            battle = request(battle, ref(current.skill)).state;
        }

        return { state: battle, value: undefined };
    },
};

export function extendTime(
    battle: BattleState,
    reference: ActivationRef,
    ticks: number,
): BattleState {
    assertSafeInteger(ticks, "skill time adjustment");

    const unit = reference.host.get(battle);
    if (unit?.lifecycle !== "ACTIVE" || (hasVitality(unit) && !isAlive(unit))) {
        return battle;
    }

    const active = reference.get(battle);
    if (active?.lifecycle !== "ACTIVE" || active.duration.type !== "TIME") {
        return battle;
    }

    const endsAtTick = Math.max(battle.tick, active.duration.endsAtTick + ticks);

    return replaceUnits(battle, [
        {
            ...unit,
            skill: {
                ...unit.skill,
                activation: { ...active, duration: { type: "TIME", endsAtTick } },
            },
        },
    ]);
}

function initialDuration(
    battle: BattleState,
    unit: Unit & SkillCapability,
    definition: DurationDefinition,
): DurationState {
    if (definition.type === "INFINITE") {
        return { type: "INFINITE" };
    }

    if (definition.type === "AMMO") {
        assertNonnegativeSafeInteger(definition.amount, "skill ammunition");

        const budget = resolveAmmoCapacity(
            definition.amount,
            contribution
                .resolve(unit.skill.ammo)
                .flatMap((input) => (typeof input === "function" ? input(battle, unit) : input)),
        );

        return { type: "AMMO", initial: budget, remaining: budget, replenished: 0 };
    }

    assertNonnegativeSafeInteger(definition.durationTicks, "skill duration ticks");

    return { type: "TIME", endsAtTick: battle.tick + definition.durationTicks };
}

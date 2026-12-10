import { replace as replaceUnits } from "../../operations.js";
import { ref, type Ref } from "../../../common/ref.js";
import { appendEvents, type State as BattleState, type Result } from "../../../battle/state.js";
import { end } from "../../../lifetime/index.js";
import { register } from "../../../lifetime/operations.js";
import type { Unit } from "../../unit.js";
import type { Action as ActionCapability, RestrictionContext } from "./capability.js";
import { hasVitality } from "../vitality/capability.js";
import { isAlive } from "../vitality/query.js";
import { resolvePeriod, resolveTimeRate } from "./timing.js";
import type { Action } from "./action.js";
import { create as createExecution, type Execution, type ExecutionRef } from "./execution.js";
import type { Definition, Id as DefinitionId, Period } from "./definition.js";
import * as cooldown from "./cooldown.js";
import { executionRefs } from "./query.js";
import { allows } from "../../../restriction.js";
import { replaceIn } from "../../../common/object.js";
import { assertFiniteNumber, assertNonnegativeNumber } from "../../../common/assert.js";

export function setState<P extends object>(
    battle: BattleState,
    reference: Ref<Action<P>>,
    state: NoInfer<P>,
): BattleState {
    const { unit, action } = getAction(battle, reference);

    return state === action.state ? battle : replaceAction(battle, unit, { ...action, state });
}

export function setCooldown(
    battle: BattleState,
    reference: Ref<Action>,
    next: cooldown.State,
): BattleState {
    const { unit, action } = getAction(battle, reference);

    if (next.mode !== action.cooldown.mode) {
        throw new TypeError("cannot change action cooldown mode");
    }

    assertNonnegativeNumber(next.periodTicks, "action cooldown period");

    if (next.mode === "PERIOD") {
        assertFiniteNumber(next.readyAtTick, "action cooldown ready tick");
    } else {
        assertNonnegativeNumber(next.remainingTicks, "action cooldown remaining ticks");
    }

    return next === action.cooldown
        ? battle
        : replaceAction(battle, unit, { ...action, cooldown: next });
}

function startCandidate<P extends object, E extends object>(
    battle: BattleState,
    reference: Ref<Action<P, E>>,
) {
    const unit = reference.host.get(battle);
    if (unit?.lifecycle !== "ACTIVE" || (hasVitality(unit) && !isAlive(unit))) {
        return null;
    }

    const action = reference.get(battle);
    if (action === undefined) {
        return null;
    }
    if (action.execution !== null) {
        return null;
    }
    if (cooldown.remaining(action.cooldown, battle.tick) > 0) {
        return null;
    }
    if (!allows(battle, { self: unit, definition: action.definition }, unit.action.restrictions)) {
        return null;
    }

    return { unit, action };
}

export function canStart<P extends object, E extends object>(
    battle: BattleState,
    reference: Ref<Action<P, E>>,
): boolean {
    return startCandidate(battle, reference) !== null;
}

export function start<P extends object, E extends object>(
    battle: BattleState,
    reference: Ref<Action<P, E>>,
): Result<Ref<Execution<E>> | null> {
    const source = reference.host;
    const initial = startCandidate(battle, reference);
    if (initial === null) {
        return { state: battle, value: null };
    }

    const initialized = (initial.action.definition as Definition<P, E>).prepare(
        battle,
        source,
        initial.action,
    );
    battle = initialized.state;

    if (initialized.value === null) {
        return { state: battle, value: null };
    }

    const latest = startCandidate(battle, reference);
    if (latest === null) {
        return { state: battle, value: null };
    }

    const { unit, action } = latest;
    const execution = createExecution(
        source,
        unit.action.nextExecutionId,
        battle.tick,
        initialized.value,
    );
    battle = replaceUnits(battle, [
        {
            ...unit,
            action: {
                ...unit.action,
                actions: unit.action.actions.replace({
                    ...action,
                    cooldown:
                        action.cooldown.mode === "PERIOD"
                            ? cooldown.reset(action.cooldown, battle.tick)
                            : action.cooldown,
                    execution,
                }),
                nextExecutionId: unit.action.nextExecutionId + 1,
            },
        },
    ]);
    const started = ref(execution);
    battle = register(battle, started, [source]);
    battle =
        (action.definition as Definition<P, E>).onStart?.(battle, source, execution, reference) ??
        battle;

    return { state: battle, value: started };
}

export function startConfigured(
    battle: BattleState,
    unit: Unit & ActionCapability,
    id: DefinitionId,
): Result<ExecutionRef | null> {
    const action = unit.action.actions.get(id);
    if (action === undefined) {
        throw new RangeError(`unknown selected action definition ${id}`);
    }

    return start(battle, ref(action));
}

export function setExecutionState<E extends object>(
    battle: BattleState,
    reference: Ref<Execution<E>>,
    state: NoInfer<E>,
): BattleState {
    const unit = reference.host.get(battle);
    if (unit === undefined) {
        throw new RangeError(`unknown unit: ${reference.host.id}`);
    }

    const action = unit.action.actions.getByExecution(reference);
    if (action === undefined) {
        throw new RangeError("unknown action execution");
    }

    return state === action.execution.state
        ? battle
        : replaceAction(battle, unit, replaceIn(action, ["execution", "state"], state));
}

export const config: Execution["config"] = {
    end: {
        prepare(battle, reference) {
            const host = reference.host.get(battle)!;
            const action = host.action.actions.getByExecution(reference)!;

            return replaceAction(
                battle,
                host,
                replaceIn(action, ["execution", "lifecycle"], "ENDING"),
            );
        },
        finalize(battle, reference, _initial, result) {
            const endingHost = reference.host.get(battle)!;
            const endingAction = endingHost.action.actions.getByExecution(reference)!;
            const definition = endingAction.definition as Definition;
            const actionRef = ref(endingAction);
            if (endingAction.cooldown.mode === "DELTA") {
                battle = resetCooldown(battle, actionRef);
            }

            battle =
                definition.onEnd?.(
                    battle,
                    reference.host,
                    endingAction.execution,
                    actionRef,
                    result,
                ) ?? battle;

            const latestHost = reference.host.get(battle)!;
            const latestAction = latestHost.action.actions.get(actionRef)!;
            battle = replaceAction(battle, latestHost, { ...latestAction, execution: null });

            return appendEvents(battle, [
                {
                    sourceUnitId: reference.host.id,
                    tick: battle.tick,
                    type: result.type === "FINISHED" ? "ACTION_FINISHED" : "ACTION_CANCELLED",
                },
            ]);
        },
        dependencyEnd: { type: "CANCELLED", reason: "SOURCE_ABSENT" },
    },
};

export function finish(battle: BattleState, reference: ExecutionRef): BattleState {
    return end(battle, reference, { type: "FINISHED" });
}

export function cancel(
    battle: BattleState,
    reference: ExecutionRef,
    reason = "CANCELLED",
): BattleState {
    return end(battle, reference, { type: "CANCELLED", reason });
}

export function cancelForUnit(
    battle: BattleState,
    source: Ref<Unit & ActionCapability>,
    reason: string,
    filter?: (battle: BattleState, context: RestrictionContext) => boolean,
): BattleState {
    const unit = source.get(battle);
    if (unit === undefined) {
        return battle;
    }

    for (const reference of executionRefs(unit)) {
        const latestHost = source.get(battle);
        const action = latestHost?.action.actions.getByExecution(reference);
        if (
            latestHost === undefined ||
            action?.execution.lifecycle !== "ACTIVE" ||
            filter?.(battle, { self: latestHost, definition: action.definition }) === false
        ) {
            continue;
        }

        battle = cancel(battle, reference, reason);
    }

    return battle;
}

export function advance(battle: BattleState, reference: ExecutionRef): BattleState {
    const source = reference.host.get(battle);
    if (source === undefined) {
        return battle;
    }

    const current = source.action.actions.getByExecution(reference);
    if (current?.execution.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (source.lifecycle !== "ACTIVE") {
        return cancel(battle, reference, "SOURCE_ABSENT");
    }

    return (current.definition as Definition).onTick(
        battle,
        reference.host,
        current.execution,
        ref(current),
    );
}

export function advanceCooldowns(
    battle: BattleState,
    candidate: Unit & ActionCapability,
): BattleState {
    const source = ref(candidate);
    const unit = source.get(battle);
    if (unit?.lifecycle !== "ACTIVE") {
        return battle;
    }

    let actions = unit.action.actions;
    let rate: number | undefined;

    for (const entry of candidate.action.actions.values()) {
        if (entry.execution !== null || entry.cooldown.mode !== "DELTA") {
            continue;
        }

        const self = actions.get(ref(entry))!;
        if (
            self.execution !== null ||
            self.cooldown.mode !== "DELTA" ||
            self.cooldown.remainingTicks === 0 ||
            (self.definition as Definition).canAdvanceCooldown?.(battle, source, self) === false
        ) {
            continue;
        }

        rate ??= Math.max(0, resolveTimeRate(unit));
        const next = cooldown.advance(self.cooldown, rate);
        if (next !== self.cooldown) {
            actions = actions.replace({ ...self, cooldown: next });
        }
    }

    return actions === unit.action.actions
        ? battle
        : replaceUnits(battle, [replaceIn(unit, ["action", "actions"], actions)]);
}

export function refreshCooldowns(
    battle: BattleState,
    source: Ref<Unit & ActionCapability>,
    type: Exclude<Period["type"], "FIXED">,
): BattleState {
    const unit = source.get(battle);
    if (unit === undefined) {
        return battle;
    }

    let actions = unit.action.actions;

    for (const self of actions.values()) {
        if (self.definition.period.type !== type || self.cooldown.mode === "DELTA") {
            continue;
        }

        const period = resolvePeriod(unit, self.definition);
        const next = cooldown.resizeKeepingProgress(self.cooldown, period, battle.tick);
        if (next !== self.cooldown) {
            actions = actions.replace({ ...self, cooldown: next });
        }
    }

    return actions === unit.action.actions
        ? battle
        : replaceUnits(battle, [replaceIn(unit, ["action", "actions"], actions)]);
}

export function resetCooldown(battle: BattleState, reference: Ref<Action>): BattleState {
    const { unit, action } = getAction(battle, reference);
    const next = cooldown.reset(action.cooldown, battle.tick);

    return next === action.cooldown
        ? battle
        : replaceAction(battle, unit, { ...action, cooldown: next });
}

export function clearCooldown(battle: BattleState, reference: Ref<Action>): BattleState {
    const { unit, action } = getAction(battle, reference);
    const next = cooldown.clear(action.cooldown, battle.tick);

    return next === action.cooldown
        ? battle
        : replaceAction(battle, unit, { ...action, cooldown: next });
}

function getAction<P extends object>(battle: BattleState, reference: Ref<Action<P>>) {
    const unit = reference.host.get(battle);
    if (unit === undefined) {
        throw new RangeError(`unknown unit: ${reference.host.id}`);
    }

    const action = reference.get(battle);
    if (action === undefined) {
        throw new TypeError("action definition is not configured for its source");
    }

    return { unit, action };
}

function replaceAction(
    battle: BattleState,
    unit: Unit & ActionCapability,
    self: Action,
): BattleState {
    return replaceUnits(battle, [
        replaceIn(unit, ["action", "actions"], unit.action.actions.replace(self)),
    ]);
}

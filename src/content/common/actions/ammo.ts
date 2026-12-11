import { assertPositiveSafeInteger } from "../../../core/common/assert.js";
import { chance } from "../../../core/battle/rng.js";
import { resolveSpareAmmoProbability } from "../../../core/effects/skill.js";

import {
    ref as executionRef,
    setExecutionState,
    type ActionCallback,
    type Execution,
} from "../../../core/unit/capability/action/index.js";
import type { Result, State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import type { Unit } from "../../../core/unit/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import {
    ref as activationRef,
    type ActivationRef,
    consume,
    check,
    type SkillCapability,
} from "../../../core/unit/capability/skill/index.js";

import {
    createPrepared,
    type Attack,
    type ReleaseCallbacks,
    type SingleAttackTiming,
    type HitType,
    type State as AttackState,
} from "./attack.js";
import type { ActionHeader } from "./timed.js";
import type { Trigger } from "./timeline.js";

export interface State {
    readonly activation: ActivationRef | null;
    readonly pendingCheck: boolean;
    readonly spared: boolean;
}

export interface AmmoPrepared<T extends Unit = Unit & Vitality> {
    readonly timing: SingleAttackTiming;
    readonly targets: readonly Ref<T>[];
    readonly hitType: HitType;
}

export interface AmmoAttackDefinition<H extends object = object, T extends Unit = Unit & Vitality>
    extends ActionHeader, ReleaseCallbacks<object, AttackState<State, T>, H & SkillCapability> {
    readonly prepare: ActionCallback<
        object,
        AttackState<State, T>,
        H & SkillCapability,
        Result<AmmoPrepared<T> | null>
    >;
    readonly ammoPerAction: number;
    readonly spareable: boolean;
    readonly consumeAt: "RELEASE" | "AFTER_OUTPUT";
    readonly checkAt: "AFTER_OUTPUT" | "ACTION_END";
}

function validateSingleRelease(triggers: readonly Trigger<string>[] | undefined): void {
    if (triggers?.length !== 1 || triggers[0]?.type !== "RELEASE") {
        throw new RangeError("ammunition attack timing must have exactly one RELEASE");
    }
}

function spend<T extends Unit>(
    battle: BattleState,
    self: Execution<AttackState<State, T>>,
    amount: number,
): BattleState {
    const reference = executionRef(self);
    const current = reference.get(battle);
    if (current?.lifecycle !== "ACTIVE" || current.state.round.data.activation === null) {
        return battle;
    }

    const activation = current.state.round.data.activation;
    const pending = setExecutionState(battle, reference, {
        ...current.state,
        round: {
            ...current.state.round,
            data: { ...current.state.round.data, pendingCheck: true },
        },
    });
    // A successful consume publishes ammunition before dispatching its reentrant notification.
    const consumed = consume(pending, activation, {
        requested: amount,
        amount: current.state.round.data.spared ? 0 : amount,
    });

    return consumed.value.type === "APPLIED" ? consumed.state : battle;
}

export function create<H extends object = object, T extends Unit = Unit & Vitality>(
    definition: AmmoAttackDefinition<H, T>,
): Attack<object, State, H & SkillCapability, T> {
    const amount = definition.ammoPerAction;
    const onRelease = definition.onRelease;
    const afterOutput = definition.afterOutput;
    const onEnd = definition.onEnd;
    assertPositiveSafeInteger(amount, "attack ammunition consumption");

    const program = createPrepared<object, State, H & SkillCapability, T>({
        ...definition,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host, self) {
            const prepared = definition.prepare(battle, host, self);
            battle = prepared.state;
            const unit = host.get(battle);
            if (prepared.value?.targets[0] === undefined || unit === undefined) {
                return { state: battle, value: null };
            }

            validateSingleRelease(prepared.value.timing.triggers);
            const activation = unit.skill.activation;

            return {
                state: battle,
                value: {
                    ...prepared.value,
                    data: {
                        activation:
                            activation?.duration.type === "AMMO" ? activationRef(activation) : null,
                        pendingCheck: false,
                        spared: false,
                    },
                },
            };
        },
        onRelease(battle, host, self, action) {
            battle = onRelease?.(battle, host, self, action) ?? battle;

            return definition.consumeAt === "RELEASE" ? spend(battle, self, amount) : battle;
        },
        afterOutput(battle, host, self, action) {
            battle = afterOutput?.(battle, host, self, action) ?? battle;

            if (definition.consumeAt === "AFTER_OUTPUT") {
                battle = spend(battle, self, amount);
            }

            if (definition.checkAt === "ACTION_END") {
                return battle;
            }

            const current = executionRef(self).get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                !current.state.round.data.pendingCheck ||
                current.state.round.data.activation === null
            ) {
                return battle;
            }

            battle = setExecutionState(battle, executionRef(current), {
                ...current.state,
                round: {
                    ...current.state.round,
                    data: { ...current.state.round.data, pendingCheck: false },
                },
            });

            return check(battle, current.state.round.data.activation);
        },
        onEnd(battle, host, self, action, end) {
            battle = onEnd?.(battle, host, self, action, end) ?? battle;
            const { activation, pendingCheck } = self.state.round.data;

            return pendingCheck && activation !== null ? check(battle, activation) : battle;
        },
    });

    return {
        ...program,
        onStart(battle, host, self, action) {
            battle = program.onStart?.(battle, host, self, action) ?? battle;

            if (!definition.spareable) {
                return battle;
            }

            const reference = executionRef(self);
            const current = reference.get(battle);
            const unit = host.get(battle);
            if (current?.lifecycle !== "ACTIVE" || unit?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const activation = current.state.round.data.activation?.get(battle);
            if (activation?.lifecycle !== "ACTIVE" || activation.duration.type !== "AMMO") {
                return battle;
            }

            const probability = resolveSpareAmmoProbability(battle, host);
            if (probability === 0) {
                return battle;
            }

            const sampled =
                probability === 1 ? { state: battle, value: true } : chance(battle, probability);

            return setExecutionState(sampled.state, reference, {
                ...current.state,
                round: {
                    ...current.state.round,
                    data: { ...current.state.round.data, spared: sampled.value },
                },
            });
        },
    };
}

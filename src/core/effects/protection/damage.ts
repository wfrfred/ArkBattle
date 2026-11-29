import type { Result, State as BattleState } from "../../battle/state.js";
import type { DamageType } from "../../battle/resource/hp/damage/index.js";
import * as decrease from "../../battle/resource/hp/decrease.js";
import type { State as PendingState, Pending, Next } from "../../battle/resource/receiving.js";
import { assert, assertNonnegativeNumber, assertPositiveSafeInteger } from "../../common/assert.js";
import { replaceIn } from "../../common/object.js";
import type { Ref } from "../../common/ref.js";
import { createRng } from "../../common/rng.js";
import {
    ref,
    remove,
    setState,
    type Definition,
    type Effect,
    type Group,
} from "../../effect/index.js";
import { available, type Lifetime } from "../../lifetime/index.js";
import type { Vitality } from "../../unit/capability/vitality/index.js";
import { removeHook, setHook } from "../../unit/hook.js";
import { update } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";

type Host = Unit & Vitality;

type Context = Extract<decrease.ReceivingContext, { readonly type: "DAMAGE" }>;

type OnBlocked = (battle: BattleState, host: Ref<Host>, context: Context) => BattleState;

type Receive<S extends object> = <T extends PendingState, R extends decrease.Reason>(
    battle: BattleState,
    self: Effect<S, Host>,
    context: Context,
    pending: Pending<R, T>,
) => Result<Next<T, R, decrease.Reason>>;

function receivingEffect<S extends object>(
    id: string,
    group: Group | null,
    initialize: Definition<S, Host>["initialize"],
    priority: number,
    receive: Receive<S>,
): Definition<S, Host> & Required<Pick<Definition<S, Host>, "onInstall">> {
    return {
        id,
        group,
        initialize,
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority,
                    invoke(current, context, pending) {
                        const active = reference.get(current);
                        if (
                            active?.lifecycle !== "ACTIVE" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type === "CANCELLED" ||
                            pending.amount <= 0
                        ) {
                            return { state: current, value: pending };
                        }

                        return receive(current, active, context, pending);
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/${id}`),
            ),
    };
}

function assertRatio(value: number, name: string): void {
    assert(
        Number.isFinite(value) && value >= 0 && value <= 1,
        `${name} must be in [0, 1]`,
        RangeError,
    );
}

export function dodge(
    chance: number,
    damageTypes: readonly DamageType[],
    priority = 0,
): Definition<object, Host> {
    assertRatio(chance, "dodge chance");
    const types = new Set(damageTypes);

    return receivingEffect(
        "protection/dodge",
        null,
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (chance === 0 || !types.has(context.calculated.type)) {
                return { state: battle, value: pending };
            }

            const rng = createRng(battle.execution.rngState);
            const value = rng.chance(chance)
                ? decrease.cancel(pending, "MISS", context.forbidden)
                : pending;

            return { state: replaceIn(battle, ["execution", "rngState"], rng.state()), value };
        },
    );
}

export interface ShieldProvider<P extends Lifetime> {
    readonly reference: Ref<P>;
    readonly hasCharge: (provider: P) => boolean;
    /** Commit the charge consumption before any operation that can reenter damage reception. */
    readonly consume: (battle: BattleState, provider: Ref<P>) => BattleState;
}

function shieldEffect<S extends object>(
    initialize: Definition<S, Host>["initialize"],
    hasCharge: (battle: BattleState, self: Effect<S, Host>) => boolean,
    consume: (battle: BattleState, self: Effect<S, Host>) => BattleState,
    onBlocked: OnBlocked | undefined,
    priority: number,
): Definition<S, Host> {
    return receivingEffect(
        "protection/shield",
        null,
        initialize,
        priority,
        (battle, self, context, pending) => {
            if (!hasCharge(battle, self)) {
                return { state: battle, value: pending };
            }

            const value = decrease.cancel(pending, "BLOCKED", context.forbidden);
            if (value.type !== "CANCELLED") {
                return { state: battle, value };
            }

            battle = consume(battle, self);

            return { state: onBlocked?.(battle, self.ref.host, context) ?? battle, value };
        },
    );
}

export function shield<P extends Lifetime>(
    provider: ShieldProvider<P>,
    onBlocked?: OnBlocked,
    priority = 0,
): Definition<object, Host> {
    return shieldEffect(
        () => ({}),
        (battle) => {
            const current = provider.reference.get(battle);

            return (
                current !== undefined &&
                available(battle, provider.reference) &&
                provider.hasCharge(current)
            );
        },
        (battle) => provider.consume(battle, provider.reference),
        onBlocked,
        priority,
    );
}

export interface CountShieldState {
    readonly charges: number;
}

export function countShield(
    charges: number,
    onBlocked?: OnBlocked,
    priority = 0,
): Definition<CountShieldState, Host> {
    assertPositiveSafeInteger(charges, "shield charges");

    return shieldEffect(
        () => ({ charges }),
        (_battle, self) => self.state.charges > 0,
        (battle, self) => {
            const remaining = self.state.charges - 1;
            const reference = ref(self);
            battle = setState(battle, reference, { charges: remaining });

            return remaining === 0 ? remove(battle, reference, "DEPLETED") : battle;
        },
        onBlocked,
        priority,
    );
}

export interface BarrierState {
    readonly amount: number;
    readonly endWhenDepleted: boolean;
}

export function setBarrierAmount(
    battle: BattleState,
    reference: Ref<Effect<BarrierState, Host>>,
    amount: number,
): BattleState {
    assertNonnegativeNumber(amount, "barrier amount");
    const self = reference.get(battle);
    if (self === undefined || self.lifecycle === "ENDING") {
        return battle;
    }

    battle = setState(battle, reference, { ...self.state, amount });

    return amount === 0 && self.state.endWhenDepleted
        ? remove(battle, reference, "DEPLETED")
        : battle;
}

export function barrier(
    amount: number,
    endWhenDepleted = true,
    priority = 0,
): Definition<BarrierState, Host> {
    assertNonnegativeNumber(amount, "barrier amount");
    const definition = receivingEffect(
        "protection/barrier",
        null,
        () => ({ amount, endWhenDepleted }),
        priority,
        (battle, self, context, pending) => {
            if (self.state.amount === 0 || context.forbidden.has("BLOCKED")) {
                return { state: battle, value: pending };
            }

            const absorbed = Math.min(self.state.amount, pending.amount);
            battle = setBarrierAmount(battle, ref(self), self.state.amount - absorbed);

            if (absorbed === pending.amount) {
                return {
                    state: battle,
                    value: decrease.cancel(pending, "BLOCKED", context.forbidden),
                };
            }

            // Shield expenditure is independent of the permission to modify a fixed amount.
            return {
                state: battle,
                value:
                    pending.type === "NORMAL"
                        ? { ...pending, amount: pending.amount - absorbed }
                        : pending,
            };
        },
    );

    return {
        ...definition,
        onInstall(battle, self) {
            battle = definition.onInstall(battle, self);

            return amount === 0 && endWhenDepleted ? remove(battle, ref(self), "DEPLETED") : battle;
        },
    };
}

export function shelter(ratio: number, priority = 0): Definition<object, Host> {
    assertRatio(ratio, "shelter ratio");

    return receivingEffect(
        "protection/shelter",
        { id: "protection/shelter", type: "DEFAULT", priority: ratio },
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (
                pending.type !== "NORMAL" ||
                (context.calculated.type !== "PHYSICAL" && context.calculated.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            return { state: battle, value: { ...pending, amount: pending.amount * (1 - ratio) } };
        },
    );
}

import type { Result, State as BattleState } from "../../battle/state.js";
import type { DamageType } from "../../battle/resource/hp/damage/index.js";
import * as decrease from "../../battle/resource/hp/decrease.js";
import type { State as PendingState, Pending, Next } from "../../battle/resource/receiving.js";
import { assert, assertNonnegativeNumber } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import * as rng from "../../battle/rng.js";
import {
    ref,
    remove,
    setState,
    type Definition,
    type Effect,
    type Group,
} from "../../effect/index.js";
import type { Vitality } from "../../unit/capability/vitality/index.js";
import { removeHook, setHook } from "../../unit/hook.js";
import { update } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";

export type DamageProtectionHost = Unit & Vitality;

type Context = Extract<decrease.ReceivingContext, { readonly type: "DAMAGE" }>;

type Receive<S extends object> = <T extends PendingState, R extends decrease.Reason>(
    battle: BattleState,
    self: Effect<S, DamageProtectionHost>,
    context: Context,
    pending: Pending<R, T>,
) => Result<Next<T, R, decrease.Reason>>;

function receivingEffect<S extends object>(
    id: string,
    group: Group | null,
    initialize: Definition<S, DamageProtectionHost>["initialize"],
    priority: number,
    receive: Receive<S>,
): Definition<S, DamageProtectionHost> &
    Required<Pick<Definition<S, DamageProtectionHost>, "onInstall">> {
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
                            pending.type === "CANCELLED"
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

export type DodgeDefinition = Definition<object, DamageProtectionHost>;

export function dodge(
    chance: number,
    damageTypes: readonly DamageType[],
    priority = 0,
): DodgeDefinition {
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

            const rolled = rng.chance(battle, chance);

            return {
                state: rolled.state,
                value: rolled.value ? decrease.cancel(pending, "MISS", context.forbidden) : pending,
            };
        },
    );
}

export type DamageBlockOnceDefinition = Definition<object, DamageProtectionHost>;

export function damageBlockOnce(priority = 0): DamageBlockOnceDefinition {
    return receivingEffect(
        "protection/damage-block-once",
        { id: "protection/damage-block-once", type: "DEFAULT", priority: 0 },
        () => ({}),
        priority,
        (battle, self, context, pending) => {
            if (pending.amount <= 0) {
                return { state: battle, value: pending };
            }

            const blocked = decrease.cancel(pending, "BLOCKED", context.forbidden);

            return {
                state:
                    blocked.type === "CANCELLED" ? remove(battle, ref(self), "DEPLETED") : battle,
                value: blocked,
            };
        },
    );
}

export interface BarrierState {
    readonly amount: number;
    readonly endWhenDepleted: boolean;
}

export type BarrierDefinition = Definition<BarrierState, DamageProtectionHost>;

export type BarrierEffect = Effect<BarrierState, DamageProtectionHost>;

export const BARRIER = "protection/barrier";

export function isBarrier(effect: Effect): effect is BarrierEffect {
    return effect.definition.id === BARRIER;
}

export function setBarrierAmount(
    battle: BattleState,
    reference: Ref<BarrierEffect>,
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

export function barrier(amount: number, endWhenDepleted = true, priority = 0): BarrierDefinition {
    assertNonnegativeNumber(amount, "barrier amount");
    const definition = receivingEffect(
        BARRIER,
        null,
        () => ({ amount, endWhenDepleted }),
        priority,
        (battle, self, context, pending) => {
            if (
                pending.amount <= 0 ||
                self.state.amount === 0 ||
                context.forbidden.has("BLOCKED")
            ) {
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

export type ShelterDefinition = Definition<object, DamageProtectionHost>;

export function shelter(ratio: number, priority = 0): ShelterDefinition {
    assertRatio(ratio, "shelter ratio");

    return receivingEffect(
        "protection/shelter",
        { id: "protection/shelter", type: "DEFAULT", priority: ratio },
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (
                pending.type !== "NORMAL" ||
                pending.amount <= 0 ||
                (context.calculated.type !== "PHYSICAL" && context.calculated.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            return { state: battle, value: { ...pending, amount: pending.amount * (1 - ratio) } };
        },
    );
}

export type FragileType = "GENERAL" | "PHYSICAL" | "ARTS" | "ELEMENTAL";

export type FragileDefinition = Definition<object, DamageProtectionHost>;

export function fragile(type: FragileType, ratio: number, priority = 0): FragileDefinition {
    assertNonnegativeNumber(ratio, "fragile ratio");

    const id = type === "GENERAL" ? "damage/fragile" : `damage/${type.toLowerCase()}-fragile`;
    const damageTypes: readonly DamageType[] =
        type === "GENERAL" ? ["PHYSICAL", "ARTS", "TRUE"] : [type];

    return receivingEffect(
        id,
        { id, type: "DEFAULT", priority: ratio },
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (
                pending.type !== "NORMAL" ||
                pending.amount <= 0 ||
                !damageTypes.includes(context.calculated.type)
            ) {
                return { state: battle, value: pending };
            }

            return { state: battle, value: { ...pending, amount: pending.amount * (1 + ratio) } };
        },
    );
}

export type DamageReductionDefinition = Definition<object, DamageProtectionHost>;

export function damageReduction(
    type: DamageType,
    amount: number,
    priority = 0,
): DamageReductionDefinition {
    assertNonnegativeNumber(amount, "damage reduction amount");

    const id = `damage/${type.toLowerCase()}-reduction`;

    return receivingEffect(
        id,
        { id, type: "DEFAULT", priority: amount },
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (pending.type !== "NORMAL" || context.calculated.type !== type) {
                return { state: battle, value: pending };
            }

            return {
                state: battle,
                value: { ...pending, amount: Math.max(0, pending.amount - amount) },
            };
        },
    );
}

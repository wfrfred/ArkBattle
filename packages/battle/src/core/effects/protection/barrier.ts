import { emitCoreEvent } from "../../battle/event.js";
import type { DamageType } from "../../battle/resource/hp/damage/contract.js";
import type { State as BattleState } from "../../battle/state.js";
import * as decrease from "../../battle/resource/hp/decrease.js";
import { assertNonnegativeNumber } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import { ref, type Effect } from "../../effect/effect.js";
import type { Definition } from "../../effect/definition.js";
import { remove, setState } from "../../effect/operations.js";
import { receivingEffect, type DamageReceivingHost } from "../damage-receiving.js";

export interface BarrierState {
    readonly amount: number;
    readonly endWhenDepleted: boolean;
}

export type BarrierDefinition = Definition<BarrierState, DamageReceivingHost>;

export type BarrierEffect = Effect<BarrierState, DamageReceivingHost>;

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

    return updateAmount(battle, self, amount, "SET");
}

function updateAmount(
    battle: BattleState,
    self: BarrierEffect,
    amount: number,
    reason: "SET" | "ABSORB",
): BattleState {
    const reference = ref(self);
    battle = setState(battle, reference, { ...self.state, amount });

    if (reason === "ABSORB" && amount < self.state.amount) {
        battle = emitCoreEvent(battle, {
            type: "BARRIER_ABSORBED",
            barrier: reference,
            amount: self.state.amount - amount,
            position: reference.host.get(battle)!.position,
        });
    }

    return amount === 0 && self.state.endWhenDepleted
        ? remove(battle, reference, "DEPLETED")
        : battle;
}

export function barrier(
    amount: number,
    endWhenDepleted = true,
    priority = 0,
    damageTypes: readonly DamageType[] | null = null,
): BarrierDefinition {
    assertNonnegativeNumber(amount, "barrier amount");
    const types = damageTypes === null ? null : new Set(damageTypes);

    const definition = receivingEffect(
        BARRIER,
        null,
        () => ({ amount, endWhenDepleted }),
        priority,
        (battle, self, context, pending) => {
            if (
                pending.amount <= 0 ||
                self.state.amount === 0 ||
                context.forbidden.has("BLOCKED") ||
                (types !== null && !types.has(context.basis.type))
            ) {
                return { state: battle, value: pending };
            }

            const absorbed = Math.min(self.state.amount, pending.amount);
            battle = updateAmount(battle, self, self.state.amount - absorbed, "ABSORB");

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

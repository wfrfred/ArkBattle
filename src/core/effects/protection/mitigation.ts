import type { DamageType } from "../../battle/resource/hp/damage/contract.js";
import * as decrease from "../../battle/resource/hp/decrease.js";
import { assert, assertNonnegativeNumber } from "../../common/assert.js";
import * as rng from "../../battle/rng.js";
import { ref } from "../../effect/effect.js";
import type { Definition } from "../../effect/definition.js";
import { remove } from "../../effect/operations.js";
import { receivingEffect, type DamageReceivingHost } from "../damage-receiving.js";

export type DodgeDefinition = Definition<object, DamageReceivingHost>;

export type DamageBlockOnceDefinition = Definition<object, DamageReceivingHost>;

export type ShelterDefinition = Definition<object, DamageReceivingHost>;

export type DamageReductionDefinition = Definition<object, DamageReceivingHost>;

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

function assertRatio(value: number, name: string): void {
    assert(
        Number.isFinite(value) && value >= 0 && value <= 1,
        `${name} must be in [0, 1]`,
        RangeError,
    );
}

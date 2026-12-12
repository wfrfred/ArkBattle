import type { DamageType } from "../../battle/resource/hp/damage/contract.js";
import * as decrease from "../../battle/resource/hp/decrease.js";
import type { State as BattleState } from "../../battle/state.js";
import { assert, assertNonnegativeNumber } from "../../common/assert.js";
import type { Ref } from "../../common/ref.js";
import * as rng from "../../battle/rng.js";
import { ref, type Effect } from "../../effect/effect.js";
import type { Definition } from "../../effect/definition.js";
import { remove, setGroupPriority } from "../../effect/operations.js";
import { receivingEffect, type DamageReceivingHost } from "../damage-receiving.js";

export type DodgeDefinition = Definition<object, DamageReceivingHost>;

export type DamageBlockOnceDefinition = Definition<object, DamageReceivingHost>;

export type ShelterDefinition = Definition<object, DamageReceivingHost>;

export type ShelterEffect = Effect<object, DamageReceivingHost>;

export type DamageReductionDefinition = Definition<object, DamageReceivingHost>;

const shelterId = "protection/shelter";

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
): DodgeDefinition {
    assertRatio(chance, "dodge chance");
    const types = new Set(damageTypes);

    return receivingEffect(
        "protection/dodge",
        null,
        () => ({}),
        priority,
        (battle, _self, context, pending) => {
            if (chance === 0 || !types.has(context.basis.type)) {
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

export function setShelterRatio(
    battle: BattleState,
    reference: Ref<ShelterEffect>,
    ratio: number,
): BattleState {
    assertRatio(ratio, "shelter ratio");
    const self = reference.get(battle);
    if (self === undefined) {
        return battle;
    }
    if (self.definition.id !== shelterId) {
        throw new TypeError("expected a shelter effect");
    }

    return setGroupPriority(battle, reference, ratio);
}

export function shelter(ratio: number, priority = 0): ShelterDefinition {
    assertRatio(ratio, "shelter ratio");

    return receivingEffect(
        shelterId,
        { id: shelterId, type: "DEFAULT", priority: ratio },
        () => ({}),
        priority,
        (battle, self, context, pending) => {
            if (
                pending.type !== "NORMAL" ||
                pending.amount <= 0 ||
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            return {
                state: battle,
                value: { ...pending, amount: pending.amount * (1 - self.groupPriority) },
            };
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
            if (pending.type !== "NORMAL" || context.basis.type !== type) {
                return { state: battle, value: pending };
            }

            return {
                state: battle,
                value: { ...pending, amount: Math.max(0, pending.amount - amount) },
            };
        },
    );
}

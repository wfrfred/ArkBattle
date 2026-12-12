import { sourceOutput } from "../battle/resource/hp/damage/hook.js";
import type { DamageType } from "../battle/resource/hp/damage/contract.js";
import { assertNonnegativeNumber } from "../common/assert.js";
import { ref } from "../effect/effect.js";
import type { Definition } from "../effect/definition.js";
import { removeHook, setHook } from "../unit/hook.js";
import { update } from "../unit/operations.js";
import type { Unit } from "../unit/unit.js";
import { receivingEffect, type DamageReceivingHost } from "./damage-receiving.js";

export type { DamageReceivingHost } from "./damage-receiving.js";

export type ArtsDamageEnhanceDefinition = Definition<object, Unit>;

export type FragileType = "GENERAL" | "PHYSICAL" | "ARTS" | "ELEMENTAL";

export type FragileDefinition = Definition<object, DamageReceivingHost>;

export function artsDamageEnhance(ratio: number, priority = 0): ArtsDamageEnhanceDefinition {
    assertNonnegativeNumber(ratio, "arts damage enhance ratio");

    const id = "damage/arts-enhance";

    return {
        id,
        group: { id, type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(sourceOutput, {
                    id: `@effect/${self.id}/${id}`,
                    priority,
                    invoke(current, context, amount) {
                        return {
                            state: current,
                            value:
                                reference.get(current)?.lifecycle === "ACTIVE" &&
                                context.basis.type === "ARTS" &&
                                context.request.nature !== "LOSS"
                                    ? amount * (1 + ratio)
                                    : amount,
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(battle, self.ref.host, removeHook(sourceOutput, `@effect/${self.id}/${id}`)),
    };
}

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
                !damageTypes.includes(context.basis.type)
            ) {
                return { state: battle, value: pending };
            }

            return { state: battle, value: { ...pending, amount: pending.amount * (1 + ratio) } };
        },
    );
}

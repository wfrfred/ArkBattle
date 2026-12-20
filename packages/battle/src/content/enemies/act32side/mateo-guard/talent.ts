import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { Hooks } from "../../../../core/hook.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";

export function resistance(ratio: number) {
    return Hooks.empty().set(receiving, {
        id: "mateo-guard/damage-resistance",
        priority: 0,
        invoke(battle, context, pending) {
            const self = context.request.target.get(battle);
            if (
                pending.type === "NORMAL" &&
                context.type === "DAMAGE" &&
                context.request.nature !== "LOSS" &&
                (context.basis.type === "PHYSICAL" || context.basis.type === "ARTS") &&
                self !== undefined &&
                blockable.hasBlockable(self) &&
                self.blockable.relation === null
            ) {
                return {
                    state: battle,
                    value: { ...pending, amount: pending.amount * (1 - ratio) },
                };
            }

            return { state: battle, value: pending };
        },
    });
}

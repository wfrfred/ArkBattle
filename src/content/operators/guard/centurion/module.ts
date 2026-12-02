import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import type { Hooks } from "../../../../core/hook.js";

export function physicalResistance(
    hooks: Hooks,
    id: string,
    protection: { readonly threshold: number; readonly reduction: number } | null,
): Hooks {
    if (protection === null) {
        return hooks;
    }

    return hooks.set(damage.beforeReceive, {
        id,
        priority: 0,
        accepts(state, { request, calculated }, pending) {
            const target = request.target.get(state);

            return (
                pending.type === "NORMAL" &&
                calculated.type === "PHYSICAL" &&
                request.nature !== "LOSS" &&
                target !== undefined &&
                hpRatio(target) > protection.threshold
            );
        },
        invoke: (state, _context, pending) => ({
            state,
            value: { ...pending, amount: pending.amount * (1 - protection.reduction) },
        }),
    });
}

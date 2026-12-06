import type { State } from "../../../../core/battle/index.js";
import { cancel, type ReceivingHook } from "../../../../core/battle/resource/hp/decrease.js";
import * as rng from "../../../../core/battle/rng.js";

export function physicalEvasion(
    id: string,
    chance: number | ((battle: State) => number),
): ReceivingHook {
    const resolveChance = typeof chance === "number" ? () => chance : chance;

    return {
        id,
        priority: 0,
        accepts: (_state, context, pending) =>
            context.type === "DAMAGE" &&
            context.request.nature !== "LOSS" &&
            context.calculated.type === "PHYSICAL" &&
            pending.type !== "CANCELLED",
        invoke(state, context, pending) {
            const probability = resolveChance(state);
            if (probability <= 0) {
                return { state, value: pending };
            }

            const rolled = rng.chance(state, probability);

            return {
                state: rolled.state,
                value: rolled.value ? cancel(pending, "MISS", context.forbidden) : pending,
            };
        },
    };
}

import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import { isInBurst } from "./trait.js";

export function burstDamage(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceOutput, {
        id: "primal-caster/burst-damage",
        priority: 0,
        invoke(battle, { request }, amount) {
            const target = request.target.get(battle);

            return {
                state: battle,
                value:
                    request.nature !== "LOSS" && target !== undefined && isInBurst(target)
                        ? amount * scale
                        : amount,
            };
        },
    });
}

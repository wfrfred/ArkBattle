import { sourceFormula } from "../../../core/battle/resource/hp/damage/index.js";
import { isFrozen } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";

export function frozenAttack(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "enemy/frozen-attack",
        priority: 0,
        accepts: (battle, { request }) =>
            request.nature !== "LOSS" && isFrozen(battle, request.target),
        invoke(battle, _context, value) {
            return {
                state: battle,
                value: {
                    ...value,
                    attack: { ...value.attack, multiplier: value.attack.multiplier * scale },
                },
            };
        },
    });
}

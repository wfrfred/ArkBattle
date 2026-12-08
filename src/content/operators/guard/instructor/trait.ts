import { blockerOf } from "../../../../core/battle/blocking/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasBlockable } from "../../../../core/unit/capability/blocking/blockable/index.js";
import { ref } from "../../../../core/unit/index.js";

export function unblockedAttack(scale: number): Hooks {
    return Hooks.empty().set(damage.sourceFormula, {
        id: "instructor/unblocked-attack",
        priority: 0,
        accepts(battle, { request }) {
            const target = request.target.get(battle);

            return (
                request.nature !== "LOSS" &&
                target !== undefined &&
                (!hasBlockable(target) || blockerOf(battle, ref(target)) !== request.source)
            );
        },
        invoke: (state, _context, value) => ({
            state,
            value: {
                ...value,
                attack: { ...value.attack, multiplier: value.attack.multiplier * scale },
            },
        }),
    });
}

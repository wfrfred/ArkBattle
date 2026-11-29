import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";

export function artsDamage(scale: number) {
    if (scale === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "frostleaf/module-arts",
        priority: 0,
        invoke(battle, { request }, parameters) {
            const source = request.source?.get(battle);
            if (source === undefined || !hasOffense(source)) {
                return { state: battle, value: parameters };
            }

            const addition: damage.Request = {
                source: request.source,
                target: request.target,
                killer: request.source,
                attackType: "ADDITION",
                applyWay: "NONE",
                nature: "DAMAGE",
                hitRecovery: true,
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: resolveAttack(battle, source),
                        multiplier: scale,
                        addition: 0,
                    },
                    penetration: { fixed: 0, proportional: 0 },
                },
            };
            const calculated = damage.calculateDamage(battle, addition, {
                exclude: [[damage.sourceFormula, null]],
            });

            return {
                state: damage.applyDamage(addition, calculated, null).state,
                value: parameters,
            };
        },
    });
}

import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { Hooks } from "../../../../core/hook.js";

export function fixedDefensePenetration(fixed: number): Hooks {
    if (fixed === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "artilleryman/fixed-defense-penetration",
        priority: 0,
        invoke: (battle, _context, parameters) => ({
            state: battle,
            value:
                parameters.type === "PHYSICAL"
                    ? {
                          ...parameters,
                          penetration: {
                              ...parameters.penetration,
                              fixed: parameters.penetration.fixed + fixed,
                          },
                      }
                    : parameters,
        }),
    });
}

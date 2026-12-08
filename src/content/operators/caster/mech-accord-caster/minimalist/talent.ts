import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { Hooks } from "../../../../../core/hook.js";
import type { Parameters } from "./parameters.js";

export function hooks(talent: Parameters["talent"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "minimalist/critical",
        priority: 0,
        invoke(battle, _context, parameters) {
            const critical = rng.chance(battle, talent.chance);

            return {
                state: critical.state,
                value: critical.value
                    ? {
                          ...parameters,
                          attack: {
                              ...parameters.attack,
                              multiplier: parameters.attack.multiplier * talent.scale,
                          },
                      }
                    : parameters,
            };
        },
    });
}

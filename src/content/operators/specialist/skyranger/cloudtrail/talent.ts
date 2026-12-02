import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasVitality,
    setContribution,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import { airborne } from "./flight.js";

export function hooks(groundDefense: number, airScale: number): Hooks {
    let hooks = Hooks.empty();
    if (groundDefense !== 0) {
        hooks = hooks.set(sourceFormula, {
            id: "cloudtrail/low-altitude-turbulence",
            priority: 0,
            invoke(battle, { request }, parametersIn) {
                return {
                    state: battle,
                    value:
                        request.source !== null && airborne(battle, request.source)
                            ? {
                                  ...parametersIn,
                                  attack: {
                                      ...parametersIn.attack,
                                      multiplier: parametersIn.attack.multiplier * airScale,
                                  },
                              }
                            : parametersIn,
                };
            },
        });
        // Defense is present only in grounded mode; liftoff keeps the unit's physical layer.
        const contribution = setContribution("defense", {
            id: "cloudtrail/low-altitude-turbulence",
            group: null,
            value: (battle, self) =>
                airborne(battle, ref(self)) ? [] : [modifier.create({ multiplier: groundDefense })],
        });
        // Unit capability initialization finishes before the entered hook.
        hooks = hooks.set(entered, {
            id: "cloudtrail/ground-defense",
            priority: 0,
            invoke: (battle, self) => ({
                state: hasVitality(self) ? update(battle, ref(self), contribution) : battle,
                value: undefined,
            }),
        });
    }

    return hooks;
}

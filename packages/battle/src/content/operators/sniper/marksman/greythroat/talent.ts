import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as rng from "../../../../../core/battle/rng.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { entered, update } from "../../../../../core/unit/index.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Parameters } from "./parameters.js";

export function hooks({ talent }: Parameters) {
    let hooks = Hooks.empty();
    if (talent !== null) {
        hooks = hooks.set(entered, {
            id: "greythroat/speed",
            priority: 0,
            invoke: (battle, unit) => ({
                state: actions.hasAction(unit)
                    ? update(
                          battle,
                          ref(unit),
                          actions.setSpeedContribution({
                              id: "greythroat/speed",
                              group: null,
                              value: [modifier({ addition: talent.speed })],
                          }),
                      )
                    : battle,
                value: undefined,
            }),
        });

        if (talent.chance > 0) {
            hooks = hooks.set(sourceFormula, {
                id: "greythroat/critical",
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
    }

    return hooks;
}

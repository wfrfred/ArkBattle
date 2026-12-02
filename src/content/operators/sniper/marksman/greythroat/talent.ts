import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { createRng } from "../../../../../core/common/rng.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { entered, tick, update } from "../../../../../core/unit/index.js";
import { rangeDamageCandidates } from "../../../../common/targeting.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Parameters } from "./parameters.js";

export function hooks({ talent, groundSpeed }: Parameters) {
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
                    const rng = createRng(battle.execution.rngState);
                    const critical = rng.chance(talent.chance);

                    return {
                        state: replaceIn(battle, ["execution", "rngState"], rng.state()),
                        value: critical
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
    if (groundSpeed !== 0) {
        hooks = hooks.set(tick, {
            id: "greythroat/ground-speed",
            priority: 0,
            invoke(battle, previous) {
                const unit = ref(previous).get(battle)!;
                if (
                    !hasClassification(unit) ||
                    !hasLayer(unit) ||
                    !hasRange(unit) ||
                    !hasOccupancy(unit) ||
                    !actions.hasAction(unit) ||
                    unit.occupancy.direction === null
                ) {
                    return { state: battle, value: undefined };
                }

                const enabled = rangeDamageCandidates(battle, unit, {
                    origin: unit.position,
                    range: fromTiles(unit.range.tiles, unit.occupancy.direction),
                    layers: ["GROUND"],
                    categories: ["DEFAULT"],
                }).some(() => true);
                const id = "greythroat/ground-speed";
                const present = unit.action.speed.contributions.some((entry) => entry.id === id);

                return {
                    state:
                        present === enabled
                            ? battle
                            : update(
                                  battle,
                                  ref(unit),
                                  enabled
                                      ? actions.setSpeedContribution({
                                            id,
                                            group: null,
                                            value: [modifier({ addition: groundSpeed })],
                                        })
                                      : actions.removeSpeedContribution(id),
                              ),
                    value: undefined,
                };
            },
        });
    }

    return hooks;
}

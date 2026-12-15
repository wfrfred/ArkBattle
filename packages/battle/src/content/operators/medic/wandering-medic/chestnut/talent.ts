import type { State } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";

type HealingMultiplier = (state: State, request: ep.Request) => number;

export function outputHooks(groundScale: number, skillMultiplier?: HealingMultiplier) {
    if (groundScale === 1 && skillMultiplier === undefined) {
        return Hooks.empty();
    }

    const groundMultiplier: (state: State, request: ep.Request) => number =
        groundScale === 1
            ? () => 1
            : (state, request) => {
                  const target = request.target.get(state);

                  return target !== undefined &&
                      hasOccupancy(target) &&
                      getTile(state.battlefield.map, target.occupancy.tile)?.state.elevation ===
                          "LOWLAND"
                      ? groundScale
                      : 1;
              };

    const restoreMultiplier = skillMultiplier ?? (() => 1);

    return Hooks.empty().set(ep.sourceOutput, {
        id: "chestnut/elemental-healing",
        priority: 0,
        invoke(state, { request }, amount) {
            return {
                state,
                value:
                    amount * groundMultiplier(state, request) * restoreMultiplier(state, request),
            };
        },
    });
}

import type { State } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { receive, type Snapshot } from "../healing.js";

export { receive } from "../healing.js";

import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function outputHooks({ groundScale, skill }: Parameters) {
    const epScale = skill.type === "S1" ? skill.epScale : 1;
    if (groundScale === 1 && epScale === 1) {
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
    const restoreMultiplier: (state: State, request: ep.Request) => number =
        epScale === 1
            ? () => 1
            : (state, request) => {
                  const source = request.source?.get(state);

                  return source !== undefined &&
                      hasSkill(source) &&
                      source.skill.activation?.lifecycle === "ACTIVE"
                      ? epScale
                      : 1;
              };

    return Hooks.empty().set(ep.output, {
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

export const normal = createBolt<Chestnut, Snapshot>("projectile_chr_chnut", 7, receive);

export const focus = createBolt<Chestnut, Snapshot>("projectile_chr_chnut_2", 7, receive);

export const repeat = createBolt<Chestnut, Snapshot>("projectile_chr_chnut_3", 7, receive);

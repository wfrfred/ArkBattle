import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { forHost } from "../../../../../core/effect/index.js";
import { healFree } from "../../../../../core/effects/protection.js";
import { Hooks } from "../../../../../core/hook.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    hasElemental,
    isRecovering,
    resolveMaxEp,
} from "../../../../../core/unit/capability/elemental/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, hpRatio } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { receive, type Snapshot } from "../healing.js";

export { receive } from "../healing.js";

import type { Parameters } from "./parameters.js";
import type { Chestnut } from "./unit.js";

export function targets(
    battle: State,
    self: Chestnut,
    range: Parameters["range"],
    epFirst: boolean,
) {
    const direction = self.occupancy.direction;
    if (direction === null) {
        return [];
    }

    const healing = targeting.healing(self)(battle);
    const elemental = targeting.elementHealing(self)(battle);
    const candidates = all(battle)
        .filter(hasTargetable)
        .filter(hasVitality)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inRange(self.position, fromTiles(range, direction)))
        .filter(
            (target) =>
                healing(target) ||
                (elemental(target) &&
                    !forHost(battle, ref(target)).some(
                        (e) => e.lifecycle === "ACTIVE" && e.definition === healFree,
                    )),
        );

    // Healing filters compare absolute available EP, with recovering targets treated as full.
    function effectiveEp(target: Unit) {
        if (!hasElemental(target)) {
            return Infinity;
        }

        const maxEp = resolveMaxEp(battle, target);

        return isRecovering(target)
            ? maxEp
            : Math.min(maxEp, ...Object.values(target.elemental.ep));
    }

    return topK(candidates, 1, (a, b) => {
        const hpOrder = hpRatio(a) - hpRatio(b);
        const epOrder = effectiveEp(a) - effectiveEp(b);

        return (epFirst ? epOrder || hpOrder : hpOrder || epOrder) || a.ref.id - b.ref.id;
    }).map(ref);
}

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

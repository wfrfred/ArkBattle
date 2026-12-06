import type { State } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { forHost } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import {
    hasElemental,
    isRecovering,
    resolveMaxEp,
} from "../../../../core/unit/capability/elemental/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { Operator } from "../../common/unit.js";

export function targets(
    battle: State,
    self: Operator,
    range: readonly TilePosition[],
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

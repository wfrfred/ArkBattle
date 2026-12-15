import type { State } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { chain, sort, topK } from "../../../../core/common/collection/order.js";
import { forHost } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import type { Range } from "../../../../core/geometry/range.js";
import {
    hasElemental,
    isRecovering,
    resolveMaxEp,
} from "../../../../core/unit/capability/elemental/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { Operator } from "../../common/unit.js";

function selection(battle: State, self: Operator, range: Range | null, epFirst: boolean) {
    const healing = targeting.healing(self)(battle);
    const elemental = targeting.elementHealing(self)(battle);
    const candidates = all(battle)
        .filter(hasVitality)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(range === null ? () => true : targeting.inRange(self.position, range))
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

    const epOrder = (a: Unit, b: Unit) => effectiveEp(a) - effectiveEp(b);
    const idOrder = (a: Unit, b: Unit) => a.ref.id - b.ref.id;
    const compare = epFirst
        ? chain(epOrder, targeting.hpRatio, idOrder)
        : chain(targeting.hpRatio, epOrder, idOrder);

    return { candidates, compare };
}

export function orderedTargets(
    battle: State,
    self: Operator,
    range: Range | null,
    epFirst: boolean,
) {
    const { candidates, compare } = selection(battle, self, range, epFirst);

    return sort(candidates, compare).map(ref);
}

export function targets(battle: State, self: Operator, range: Range, epFirst: boolean) {
    const { candidates, compare } = selection(battle, self, range, epFirst);

    return topK(candidates, 1, compare).map(ref);
}

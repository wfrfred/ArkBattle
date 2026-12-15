import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import type { SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { createSessionNormal, eligibleTargets } from "../attack.js";
import { isFriend } from "./summons/unit.js";
import type { Closure } from "./unit.js";

export const mainTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    minScale: 0,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
};

export function skillTargets(
    battle: BattleState,
    source: Closure,
    count: number,
    borrowed: readonly ((target: Unit) => boolean)[],
) {
    const local = inRange(source.position, resolveRange(source));
    const candidates = eligibleTargets(battle, source).filter((target) => {
        if (local(target) || borrowed.some((contains) => contains(target))) {
            return true;
        }

        const blocker = blockable.hasBlockable(target)
            ? blockerOf(battle, ref(target))?.get(battle)
            : undefined;

        return blocker !== undefined && isFriend(battle, ref(source), blocker);
    });

    return topK(candidates, count, hatred(battle)).map(ref);
}

export function createNormal() {
    return createSessionNormal<Closure>(
        { ...mainTiming, beginTicks: 6 },
        { id: "projectile_chr_closur", speedPerSecond: 10 },
    );
}

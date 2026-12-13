import { blockerOf } from "../../../../../core/battle/blocking/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { createSessionNormal, targets, timing } from "../attack.js";
import { isFriend } from "./summons/unit.js";
import type { Closure } from "./unit.js";

export const mainTiming = timing({ beginTicks: 0, releaseTicks: 12, minScale: 0, maxScale: 1 });

export function skillTargets(
    battle: BattleState,
    source: Closure,
    count: number,
    borrowed: readonly ((target: Unit) => boolean)[],
) {
    return targets(battle, source, count, (target) => {
        if (borrowed.some((contains) => contains(target))) {
            return true;
        }

        const blocker = blockable.hasBlockable(target)
            ? blockerOf(battle, ref(target))?.get(battle)
            : undefined;

        return blocker !== undefined && isFriend(battle, ref(source), blocker);
    });
}

export function createNormal() {
    return createSessionNormal<Closure>(
        { ...mainTiming, beginTicks: 6 },
        { id: "projectile_chr_closur", speedPerSecond: 10 },
    );
}

import type { State as BattleState } from "../../../core/battle/index.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
} from "../../../core/common/assert.js";
import { topK } from "../../../core/common/collection/order.js";
import type { Query } from "../../../core/common/query.js";
import type { Ref } from "../../../core/common/ref.js";
import { ref, type Unit } from "../../../core/unit/index.js";

export interface Selection<T extends Unit> {
    readonly maxTargets: number;
    readonly candidates: (previous: T) => Query<T>;
    readonly compare: (previous: T) => (left: T, right: T) => number;
}

export function select<T extends Unit>(
    initial: T,
    { maxTargets, candidates, compare }: Selection<T>,
): readonly Ref<T>[] {
    assertNonnegativeSafeInteger(maxTargets, "chain maxTargets");
    const visited = new Set<Ref<T>>();
    let current = initial;

    while (visited.size < maxTargets) {
        visited.add(ref(current));

        if (visited.size === maxTargets) {
            break;
        }

        const [next] = topK(
            candidates(current).filter((candidate) => !visited.has(ref(candidate))),
            1,
            compare(current),
        );
        if (next === undefined) {
            break;
        }

        current = next;
    }

    return [...visited];
}

export function execute<T extends Unit>(
    battle: BattleState,
    targets: Iterable<Ref<T>>,
    jumpMultiplier: number,
    output: (battle: BattleState, target: Ref<T>, multiplier: number) => BattleState,
): BattleState {
    assertNonnegativeNumber(jumpMultiplier, "chain jumpMultiplier");
    let multiplier = 1;

    // Locked slots keep their ordinal even when the output rejects a target.
    for (const target of targets) {
        battle = output(battle, target, multiplier);
        multiplier *= jumpMultiplier;
    }

    return battle;
}

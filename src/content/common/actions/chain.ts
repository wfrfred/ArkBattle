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
    readonly freeSegment?: (target: T) => boolean;
}

export type Segment<T extends Unit> = Readonly<{
    target: Ref<T>;
    free: boolean;
}>;

export function select<T extends Unit>(
    initial: T,
    { maxTargets, candidates, compare, freeSegment }: Selection<T>,
): readonly Segment<T>[] {
    assertNonnegativeSafeInteger(maxTargets, "chain maxTargets");
    const visited = new Set<Ref<T>>();
    const segments: Segment<T>[] = [];
    let paid = 0;
    let current = initial;

    while (paid < maxTargets) {
        const target = ref(current);
        const free = freeSegment?.(current) ?? false;
        visited.add(target);
        segments.push({ target, free });

        if (!free) {
            paid++;
        }

        if (paid === maxTargets) {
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

    return segments;
}

export function execute<T extends Unit>(
    battle: BattleState,
    segments: Iterable<Segment<T>>,
    jumpMultiplier: number,
    output: (battle: BattleState, target: Ref<T>, multiplier: number) => BattleState,
): BattleState {
    assertNonnegativeNumber(jumpMultiplier, "chain jumpMultiplier");
    let multiplier = 1;

    // Locked slots keep their ordinal even when the output rejects a target.
    for (const { target, free } of segments) {
        battle = output(battle, target, multiplier);

        if (!free) {
            multiplier *= jumpMultiplier;
        }
    }

    return battle;
}

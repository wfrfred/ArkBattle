import { assertNonnegativeNumber, assertNonnegativeSafeInteger } from "../../core/common/assert.js";
import { chain, topK } from "../../core/common/collection/order.js";
import type { Query } from "../../core/common/query.js";
import type { Ref } from "../../core/common/ref.js";
import { ref, type Unit } from "../../core/unit/index.js";

export function selectUnvisited<T extends Unit>(
    candidates: Query<T>,
    compare: (left: T, right: T) => number,
    history: readonly Ref<Unit>[],
): T | undefined {
    const visited = new Set(history);

    return topK(
        candidates.filter((candidate) => !visited.has(ref(candidate))),
        1,
        compare,
    )[0];
}

export function selectPreferUnvisited<T extends Unit>(
    candidates: Query<T>,
    compare: (left: T, right: T) => number,
    history: readonly Ref<Unit>[],
): T | undefined {
    const visited = new Set(history);
    const previous = history.at(-1);
    const order = chain(
        (left: T, right: T) => Number(visited.has(ref(left))) - Number(visited.has(ref(right))),
        compare,
    );

    return topK(
        candidates.filter((candidate) => ref(candidate) !== previous),
        1,
        order,
    )[0];
}

export type NextTarget<T extends Unit> = (previous: T, history: readonly Ref<T>[]) => T | undefined;

export function path<T extends Unit>(
    initial: T,
    next: NextTarget<T>,
    maxTargets: number,
): readonly Ref<T>[] {
    assertNonnegativeSafeInteger(maxTargets, "chain maxTargets");
    const targets: Ref<T>[] = [];
    let current: T | undefined = initial;

    while (current !== undefined && targets.length < maxTargets) {
        targets.push(ref(current));

        if (targets.length === maxTargets) {
            break;
        }

        current = next(current, targets);
    }

    return targets;
}

export function attenuate<T extends Unit>(
    targets: readonly Ref<T>[],
    jumpMultiplier: number,
    exemptionsAfter?: (target: Ref<T>) => number,
): readonly { readonly target: Ref<T>; readonly multiplier: number }[] {
    assertNonnegativeNumber(jumpMultiplier, "chain jumpMultiplier");
    let multiplier = 1;
    let remaining = 0;

    return targets.map((target) => {
        const segment = { target, multiplier };
        const exemptions = exemptionsAfter?.(target) ?? 0;
        assertNonnegativeSafeInteger(exemptions, "chain exemptionsAfter");

        if (exemptions > 0) {
            remaining = exemptions;
        }
        if (remaining > 0) {
            remaining--;
        } else {
            multiplier *= jumpMultiplier;
        }

        return segment;
    });
}

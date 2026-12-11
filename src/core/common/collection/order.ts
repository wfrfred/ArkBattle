import { assertNonnegativeSafeInteger } from "../assert.js";

type Comparator<in T> = (left: T, right: T) => number;

type Requirements<C extends readonly Comparator<never>[]> =
    C[number] extends Comparator<infer T> ? T : never;

export function chain<const C extends readonly [Comparator<never>, ...Comparator<never>[]]>(
    ...comparators: C
): Comparator<Requirements<C>> {
    return (left, right) => {
        let result = 0;

        for (const compare of comparators) {
            result = (compare as Comparator<Requirements<C>>)(left, right);

            if (result) {
                return result;
            }
        }

        return result;
    };
}

export function sort<T>(
    candidates: Iterable<T>,
    compare: (left: T, right: T) => number,
): readonly T[] {
    return [...candidates].sort(compare);
}

export function topK<T>(
    candidates: Iterable<T>,
    k: number,
    compare: (left: T, right: T) => number,
): readonly T[] {
    assertNonnegativeSafeInteger(k, "k");

    if (k === 0) {
        return [];
    }

    if (k === 1) {
        const result: T[] = [];

        for (const value of candidates) {
            if (result.length === 0 || compare(value, result[0]!) < 0) {
                result[0] = value;
            }
        }

        return result;
    }

    const heap: { readonly value: T; readonly index: number }[] = [];
    const order = (left: (typeof heap)[number], right: (typeof heap)[number]) =>
        compare(left.value, right.value) || left.index - right.index;

    let index = 0;

    for (const value of candidates) {
        const entry = { value, index: index++ };

        if (heap.length < k) {
            heap.push(entry);
            let child = heap.length - 1;

            while (child > 0) {
                const parent = Math.floor((child - 1) / 2);
                if (order(heap[child]!, heap[parent]!) <= 0) {
                    break;
                }

                [heap[child], heap[parent]] = [heap[parent]!, heap[child]!];
                child = parent;
            }
        } else if (order(entry, heap[0]!) < 0) {
            heap[0] = entry;
            let parent = 0;

            while (parent * 2 + 1 < heap.length) {
                const left = parent * 2 + 1;
                const right = left + 1;
                let worst = left;

                if (right < heap.length && order(heap[right]!, heap[left]!) > 0) {
                    worst = right;
                }
                if (order(heap[parent]!, heap[worst]!) >= 0) {
                    break;
                }

                [heap[parent], heap[worst]] = [heap[worst]!, heap[parent]!];
                parent = worst;
            }
        }
    }

    return heap.sort(order).map((entry) => entry.value);
}

// Matching elements retain their relative order; nonmatching elements may be reordered.
export function prioritize<T>(ordered: Iterable<T>, matches: (value: T) => boolean): readonly T[] {
    const result = [...ordered];
    let prefix = 0;

    for (let index = 0; index < result.length; index++) {
        if (matches(result[index]!)) {
            [result[prefix], result[index]] = [result[index]!, result[prefix]!];
            prefix++;
        }
    }

    return result;
}

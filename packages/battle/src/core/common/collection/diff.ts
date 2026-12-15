export interface Diff<T> {
    readonly removed: readonly T[];
    readonly kept: readonly T[];
    readonly added: readonly T[];
}

export function diff<T>(previous: Iterable<T>, next: Iterable<T>): Diff<T> {
    const before = new Set(previous);
    const after = new Set(next);
    const removed: T[] = [];
    const kept: T[] = [];
    const added: T[] = [];

    for (const value of before) {
        (after.has(value) ? kept : removed).push(value);
    }

    for (const value of after) {
        if (!before.has(value)) {
            added.push(value);
        }
    }

    return { removed, kept, added };
}

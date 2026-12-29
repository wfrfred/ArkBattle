import { resolve, type Contribution } from "./contribution.js";

export interface Restriction<S, C> {
    readonly allows: (state: S, context: C) => boolean;
}

export function validateRestrictions<S, C>(
    entries: readonly Contribution<Restriction<S, C>>[],
): void {
    const ids = new Set<string>();

    for (const { id } of entries) {
        if (ids.has(id)) {
            throw new TypeError(`duplicate restriction identity: ${id}`);
        }

        ids.add(id);
    }
}

export function allows<S, C>(
    state: S,
    context: C,
    entries: readonly Contribution<Restriction<S, C>>[],
    ignore?: (restriction: Restriction<S, C>) => boolean,
): boolean {
    return allowsResolved(state, context, resolve(entries), ignore);
}

export function allowsResolved<S, C>(
    state: S,
    context: C,
    restrictions: readonly Restriction<S, C>[],
    ignore?: (restriction: Restriction<S, C>) => boolean,
): boolean {
    return restrictions.every(
        (restriction) => (ignore?.(restriction) ?? false) || restriction.allows(state, context),
    );
}

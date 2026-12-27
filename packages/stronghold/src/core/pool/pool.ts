import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";

export type Definition<D> = ReadonlyMap<D, number>;

export interface State<D> {
    readonly definition: Definition<D>;
    readonly occupied: ReadonlyMap<D, number>;
}

export function initialize<D>(definition: Definition<D>): State<D> {
    for (const capacity of definition.values()) {
        assertNonnegativeSafeInteger(capacity, "pool capacity");
    }

    return { definition, occupied: new Map() };
}

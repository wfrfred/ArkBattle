import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";

export type Definition<D> = ReadonlyMap<D, number>;

export interface State<D> {
    readonly definition: Definition<D>;
    readonly occupied: ReadonlyMap<D, number>;
}

export interface Entry<D> {
    readonly definition: D;
    readonly count: number;
}

export function initialize<D>(definition: Definition<D>): State<D> {
    for (const capacity of definition.values()) {
        assertNonnegativeSafeInteger(capacity, "pool capacity");
    }

    return { definition, occupied: new Map() };
}

export function remaining<D>(pool: State<D>, definition: D): number {
    const capacity = pool.definition.get(definition);
    if (capacity === undefined) {
        throw new RangeError("unknown pool definition");
    }

    return Math.max(0, capacity - (pool.occupied.get(definition) ?? 0));
}

export function occupy<D>(pool: State<D>, entries: Iterable<Entry<D>>): State<D> {
    let occupied: Map<D, number> | undefined;

    for (const { definition, count } of entries) {
        assertPositiveSafeInteger(count, "copies to occupy");

        if (!pool.definition.has(definition)) {
            throw new RangeError("unknown pool definition");
        }

        // 已上架的最后一份可以在多个席位成交，超额部分也必须等量归还。
        occupied ??= new Map(pool.occupied);
        const total = (occupied.get(definition) ?? 0) + count;
        assertPositiveSafeInteger(total, "occupied copies");
        occupied.set(definition, total);
    }

    if (!occupied) {
        return pool;
    }

    return { ...pool, occupied };
}

export function release<D>(pool: State<D>, entries: Iterable<Entry<D>>): State<D> {
    let occupied: Map<D, number> | undefined;

    for (const { definition, count } of entries) {
        assertPositiveSafeInteger(count, "copies to release");
        occupied ??= new Map(pool.occupied);
        const total = (occupied.get(definition) ?? 0) - count;
        assertNonnegativeSafeInteger(total, "occupied copies");

        if (total === 0) {
            occupied.delete(definition);
        } else {
            occupied.set(definition, total);
        }
    }

    if (!occupied) {
        return pool;
    }

    return { ...pool, occupied };
}

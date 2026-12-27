import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";

export type Definition<D> = ReadonlyMap<D, number>;

export interface State<D> {
    readonly definition: Definition<D>;
    readonly occupied: ReadonlyMap<D, number>;
}

export interface Candidate<D> {
    readonly definition: D;
    readonly remaining: number;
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

export function available<D>(pool: State<D>): Candidate<D>[] {
    const candidates: Candidate<D>[] = [];

    for (const definition of pool.definition.keys()) {
        const count = remaining(pool, definition);
        if (count > 0) {
            candidates.push({ definition, remaining: count });
        }
    }

    return candidates;
}

export function occupy<D>(pool: State<D>, definition: D, count: number): State<D> {
    assertPositiveSafeInteger(count, "copies to occupy");

    if (!pool.definition.has(definition)) {
        throw new RangeError("unknown pool definition");
    }

    // 已上架的最后一份可以在多个席位成交，超额部分也必须等量归还。
    const total = (pool.occupied.get(definition) ?? 0) + count;
    assertPositiveSafeInteger(total, "occupied copies");

    return { ...pool, occupied: new Map(pool.occupied).set(definition, total) };
}

export function release<D>(pool: State<D>, definition: D, count: number): State<D> {
    assertPositiveSafeInteger(count, "copies to release");
    const total = (pool.occupied.get(definition) ?? 0) - count;
    assertNonnegativeSafeInteger(total, "occupied copies");
    const occupied = new Map(pool.occupied);
    if (total === 0) {
        occupied.delete(definition);
    } else {
        occupied.set(definition, total);
    }

    return { ...pool, occupied };
}

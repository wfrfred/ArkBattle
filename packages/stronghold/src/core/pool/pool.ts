import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";

export interface Entry<D> {
    readonly definition: D;
    readonly capacity: number;
}

export interface Definition<D extends { readonly id: string }> {
    readonly entries: ReadonlyMap<D["id"], Entry<D>>;
}

export interface State<D extends { readonly id: string }> {
    readonly definition: Definition<D>;
    readonly occupied: ReadonlyMap<D["id"], number>;
}

export interface Candidate<D> {
    readonly definition: D;
    readonly remaining: number;
}

export function initialize<D extends { readonly id: string }>(definition: Definition<D>): State<D> {
    for (const [id, entry] of definition.entries) {
        if (!id || id !== entry.definition.id) {
            throw new RangeError("pool entry must match its definition id");
        }

        assertNonnegativeSafeInteger(entry.capacity, "pool capacity");
    }

    return { definition, occupied: new Map() };
}

export function remaining<D extends { readonly id: string }>(pool: State<D>, id: D["id"]): number {
    const entry = pool.definition.entries.get(id);
    if (!entry) {
        throw new RangeError(`unknown pool entry ${id}`);
    }

    return Math.max(0, entry.capacity - (pool.occupied.get(id) ?? 0));
}

export function available<D extends { readonly id: string }>(pool: State<D>): Candidate<D>[] {
    const candidates: Candidate<D>[] = [];

    for (const [id, { definition }] of pool.definition.entries) {
        const count = remaining(pool, id);
        if (count > 0) {
            candidates.push({ definition, remaining: count });
        }
    }

    return candidates;
}

export function occupy<D extends { readonly id: string }>(
    pool: State<D>,
    id: D["id"],
    count: number,
): State<D> {
    assertPositiveSafeInteger(count, "copies to occupy");

    if (!pool.definition.entries.has(id)) {
        throw new RangeError(`unknown pool entry ${id}`);
    }

    // 已上架的最后一份可以在多个席位成交，超额部分也必须等量归还。
    const total = (pool.occupied.get(id) ?? 0) + count;
    assertPositiveSafeInteger(total, "occupied copies");

    return { ...pool, occupied: new Map(pool.occupied).set(id, total) };
}

export function release<D extends { readonly id: string }>(
    pool: State<D>,
    id: D["id"],
    count: number,
): State<D> {
    assertPositiveSafeInteger(count, "copies to release");
    const total = (pool.occupied.get(id) ?? 0) - count;
    assertNonnegativeSafeInteger(total, "occupied copies");
    const occupied = new Map(pool.occupied);
    if (total === 0) {
        occupied.delete(id);
    } else {
        occupied.set(id, total);
    }

    return { ...pool, occupied };
}

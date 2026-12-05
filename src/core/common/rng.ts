import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
    assertPositiveNumber,
} from "./assert.js";

export type Seed = number;

const UINT32_RANGE = 2 ** 32;

export type NonEmptyArray<T> = readonly [T, ...T[]];

export interface Result<T> {
    readonly state: Seed;
    readonly value: T;
}

export function normalizeSeed(seed: Seed): Seed {
    if (!Number.isInteger(seed) || seed < 0 || seed >= UINT32_RANGE) {
        throw new RangeError("seed must be an unsigned 32-bit integer");
    }

    return seed >>> 0;
}

function draw(seed: Seed): Result<number> {
    const state = (seed + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return { state, value: ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE };
}

/** @returns A value in [0, 1) and the next seed. */
export function next(seed: Seed): Result<number> {
    return draw(normalizeSeed(seed));
}

export function int(seed: Seed, upperExclusive: number): Result<number>;
export function int(seed: Seed, lowerInclusive: number, upperExclusive: number): Result<number>;
export function int(seed: Seed, lowerOrUpper: number, upperExclusive?: number): Result<number> {
    seed = normalizeSeed(seed);
    const lower = upperExclusive === undefined ? 0 : lowerOrUpper;
    const upper = upperExclusive ?? lowerOrUpper;

    if (!Number.isSafeInteger(lower) || !Number.isSafeInteger(upper) || lower >= upper) {
        throw new RangeError(`invalid integer range [${lower}, ${upper})`);
    }

    const width = upper - lower;
    if (width > UINT32_RANGE) {
        throw new RangeError("integer range width must not exceed 2 ** 32");
    }

    const { state, value } = draw(seed);

    return { state, value: lower + Math.floor(value * width) };
}

export function chance(seed: Seed, probability: number): Result<boolean> {
    seed = normalizeSeed(seed);

    if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
        throw new RangeError("probability must be a finite number in [0, 1]");
    }

    const { state, value } = draw(seed);

    return { state, value: value < probability };
}

export function pick<T>(seed: Seed, items: NonEmptyArray<T>): Result<T> {
    const { state, value } = int(seed, items.length);

    return { state, value: items[value]! };
}

export function weighted<T>(seed: Seed, items: NonEmptyArray<readonly [T, number]>): Result<T> {
    seed = normalizeSeed(seed);
    let total = 0;
    let lastPositive: T | undefined;

    for (const [item, weight] of items) {
        assertNonnegativeNumber(weight, "weight");

        if (weight > 0) {
            lastPositive = item;
        }

        total += weight;
    }

    assertPositiveNumber(total, "total weight");

    const { state, value } = draw(seed);
    let target = value * total;

    for (const [item, weight] of items) {
        target -= weight;

        if (target < 0) {
            return { state, value: item };
        }
    }

    return { state, value: lastPositive! };
}

export function shuffle<T>(seed: Seed, items: readonly T[]): Result<T[]> {
    seed = normalizeSeed(seed);
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const { state, value: j } = int(seed, i + 1);
        seed = state;
        const tmp = result[i]!;

        result[i] = result[j]!;
        result[j] = tmp;
    }

    return { state: seed, value: result };
}

export function sample<T>(seed: Seed, items: Iterable<T>, count: number): Result<readonly T[]> {
    seed = normalizeSeed(seed);
    assertNonnegativeSafeInteger(count, "sample count");

    if (count === 0) {
        return { state: seed, value: [] };
    }

    const pool = [...items];
    const size = Math.min(count, pool.length);

    for (let index = 0; index < size; index++) {
        const { state, value } = int(seed, pool.length - index);
        seed = state;
        const selected = index + value;

        [pool[index], pool[selected]] = [pool[selected]!, pool[index]!];
    }

    return { state: seed, value: pool.slice(0, size) };
}

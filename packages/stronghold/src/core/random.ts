import { int, type Seed } from "arkbattle/core/common/rng.js";

export function deriveSeed(seed: Seed, ...coordinates: readonly number[]): Seed {
    for (const coordinate of coordinates) {
        seed = int((seed ^ coordinate) >>> 0, 2 ** 32).value;
    }
    return seed;
}

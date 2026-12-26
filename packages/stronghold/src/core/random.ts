import { int, sample, type Seed } from "arkbattle/core/common/rng.js";
import { requirePlayer, updatePlayer, type MatchState, type Result } from "./match.js";
import type { PlayerIndex } from "./player.js";

export function sampleForPlayer<T>(
    match: MatchState,
    player: PlayerIndex,
    items: Iterable<T>,
    count: number,
): Result<readonly T[]> {
    const self = requirePlayer(match, player);
    const { state: rngState, value } = sample(self.rngState, items, count);

    return {
        state:
            rngState === self.rngState
                ? match
                : updatePlayer(match, player, (current) => ({ ...current, rngState })),
        value,
    };
}

export function deriveSeed(seed: Seed, ...coordinates: readonly number[]): Seed {
    for (const coordinate of coordinates) {
        seed = int((seed ^ coordinate) >>> 0, 2 ** 32).value;
    }

    return seed;
}

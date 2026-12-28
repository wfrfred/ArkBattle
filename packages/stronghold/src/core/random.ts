import type { Ref } from "./common/ref.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import * as rng from "arkbattle/core/common/rng.js";
import type { MatchState, Result } from "./match.js";
import type { PlayerState } from "./player.js";

export function sample<T>(
    match: MatchState,
    player: Ref<PlayerState>,
    items: Iterable<T>,
    count: number,
): Result<readonly T[]> {
    const { state: rngState, value } = rng.sample(player.get(match)!.rngState, items, count);

    return { state: replaceIn(match, ["players", player.index, "rngState"], rngState), value };
}

export function deriveSeed(seed: rng.Seed, ...coordinates: readonly number[]): rng.Seed {
    for (const coordinate of coordinates) {
        seed = rng.int((seed ^ coordinate) >>> 0, 2 ** 32).value;
    }

    return seed;
}

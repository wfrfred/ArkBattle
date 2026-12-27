import { replaceIn } from "arkbattle/core/common/object.js";
import * as rng from "arkbattle/core/common/rng.js";
import type { MatchState, Result } from "./match.js";
import type { PlayerIndex } from "./player.js";

function commitDraw<T>(
    match: MatchState,
    player: PlayerIndex,
    { state: rngState, value }: rng.Result<T>,
): Result<T> {
    return { state: replaceIn(match, ["players", player, "rngState"], rngState), value };
}

export function next(match: MatchState, player: PlayerIndex): Result<number> {
    return commitDraw(match, player, rng.next(match.players[player]!.rngState));
}

export function sample<T>(
    match: MatchState,
    player: PlayerIndex,
    items: Iterable<T>,
    count: number,
): Result<readonly T[]> {
    return commitDraw(match, player, rng.sample(match.players[player]!.rngState, items, count));
}

export function deriveSeed(seed: rng.Seed, ...coordinates: readonly number[]): rng.Seed {
    for (const coordinate of coordinates) {
        seed = rng.int((seed ^ coordinate) >>> 0, 2 ** 32).value;
    }

    return seed;
}

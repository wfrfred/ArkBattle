import { replaceIn } from "../common/object.js";
import * as rng from "../common/rng.js";
import type { Result, State as BattleState } from "./state.js";

function commitDraw<T>(battle: BattleState, { state: seed, value }: rng.Result<T>): Result<T> {
    return { state: replaceIn(battle, ["execution", "rngState"], seed), value };
}

export function next(battle: BattleState): Result<number> {
    return commitDraw(battle, rng.next(battle.execution.rngState));
}

export function int(battle: BattleState, upperExclusive: number): Result<number>;
export function int(
    battle: BattleState,
    lowerInclusive: number,
    upperExclusive: number,
): Result<number>;
export function int(
    battle: BattleState,
    lowerOrUpper: number,
    upperExclusive?: number,
): Result<number> {
    const seed = battle.execution.rngState;

    return commitDraw(
        battle,
        upperExclusive === undefined
            ? rng.int(seed, lowerOrUpper)
            : rng.int(seed, lowerOrUpper, upperExclusive),
    );
}

export function chance(battle: BattleState, probability: number): Result<boolean> {
    return commitDraw(battle, rng.chance(battle.execution.rngState, probability));
}

export function pick<T>(battle: BattleState, items: rng.NonEmptyArray<T>): Result<T> {
    return commitDraw(battle, rng.pick(battle.execution.rngState, items));
}

export function weighted<T>(
    battle: BattleState,
    items: rng.NonEmptyArray<readonly [T, number]>,
): Result<T> {
    return commitDraw(battle, rng.weighted(battle.execution.rngState, items));
}

export function shuffle<T>(battle: BattleState, items: readonly T[]): Result<T[]> {
    return commitDraw(battle, rng.shuffle(battle.execution.rngState, items));
}

export function sample<T>(
    battle: BattleState,
    items: Iterable<T>,
    count: number,
): Result<readonly T[]> {
    return commitDraw(battle, rng.sample(battle.execution.rngState, items, count));
}

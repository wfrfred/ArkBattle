import { set } from "arkbattle/core/common/collection/entries.js";
import * as common from "arkbattle/core/common/hook.js";
import type { Ref } from "./common/ref.js";
import type { MatchState, Result } from "./match.js";
import type { PlayerState } from "./player.js";

export { key } from "arkbattle/core/common/hook.js";

export type Hook<C, T = void> = common.Hook<MatchState, C, T>;

interface Context {
    readonly player: Ref<PlayerState>;
}

export function dispatch<C extends Context, T>(
    match: MatchState,
    key: common.Key<Hook<C, T>>,
    context: C,
    initial: T,
    snapshot: MatchState = match,
): Result<T> {
    const { player } = context;

    return common.dispatch(match, context, initial, {
        candidates: () => player.get(snapshot)!.hooks.get(key),
        find: (current, id) => player.get(current)!.hooks.find(key, id),
    });
}

export function notify<C extends Context>(
    match: MatchState,
    key: common.Key<Hook<C>>,
    context: C,
): MatchState {
    return dispatch(match, key, context, undefined).state;
}

export function notifyAll<C extends Context>(
    match: MatchState,
    key: common.Key<Hook<C>>,
    contexts: readonly C[],
): MatchState {
    const snapshot = match;

    for (const context of contexts) {
        match = dispatch(match, key, context, undefined, snapshot).state;
    }

    return match;
}

export function dispatchLocal<C>(
    match: MatchState,
    hooks: readonly Hook<C>[] | undefined,
    context: C,
    shouldContinue?: (match: MatchState) => boolean,
): MatchState {
    if (!hooks?.length) {
        return match;
    }

    const entries = hooks.reduce<readonly Hook<C>[]>(set, []);

    return common.dispatch(match, context, undefined, {
        candidates: () => entries,
        find: (_, id) => entries.find((entry) => entry.id === id),
        stop: (state) => shouldContinue?.(state) === false,
    }).state;
}

export type Invocation = (match: MatchState) => MatchState;

export function invokeAll(match: MatchState, candidates: readonly Invocation[]): MatchState {
    for (const invoke of candidates) {
        match = invoke(match);
    }

    return match;
}

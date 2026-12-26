import type { MatchState } from "./match.js";

export interface Hook<C> {
    readonly accepts?: (match: MatchState, context: C) => boolean;
    readonly invoke: (match: MatchState, context: C) => MatchState;
}

export type Contribution<C, V> = (match: MatchState, context: C) => V;

export function dispatch<C>(
    match: MatchState,
    hooks: readonly Hook<C>[] | undefined,
    context: C,
    valid?: (match: MatchState) => boolean,
): MatchState {
    for (const hook of hooks ?? []) {
        if (valid && !valid(match)) {
            break;
        }
        if (!hook.accepts || hook.accepts(match, context)) {
            match = hook.invoke(match, context);
        }
    }
    return match;
}

export type Invocation = (match: MatchState) => MatchState;

export function invokeAll(match: MatchState, candidates: readonly Invocation[]): MatchState {
    for (const invoke of candidates) {
        match = invoke(match);
    }
    return match;
}

import type { MatchState, Result } from "./match.js";

export interface Hook<C, T = void> {
    readonly id: string;
    readonly priority: number;
    readonly accepts?: (match: MatchState, context: C, current: T) => boolean;
    readonly invoke: (match: MatchState, context: C, current: T) => Result<T>;
}

export type Contribution<C, V> = (match: MatchState, context: C) => V;

export function invokeHook<C, T>(
    match: MatchState,
    hook: Hook<C, T>,
    context: C,
    current: T,
): Result<T> {
    if (hook.accepts && !hook.accepts(match, context, current)) {
        return { state: match, value: current };
    }

    return hook.invoke(match, context, current);
}

export function ordered<T extends { readonly priority: number }>(
    hooks: readonly T[] | undefined,
): readonly T[] {
    if (!hooks || hooks.length < 2) {
        return hooks ?? [];
    }

    return [...hooks].sort((a, b) => b.priority - a.priority);
}

export function dispatch<C>(
    match: MatchState,
    hooks: readonly Hook<C>[] | undefined,
    context: C,
    shouldContinue?: (match: MatchState) => boolean,
): MatchState {
    for (const hook of ordered(hooks)) {
        if (shouldContinue && !shouldContinue(match)) {
            break;
        }

        match = invokeHook(match, hook, context, undefined).state;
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

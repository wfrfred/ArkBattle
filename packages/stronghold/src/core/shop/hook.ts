import { invokeHook, ordered, type Hook } from "../hook.js";
import type { MatchState, Result } from "../match.js";
import type { Context, Page, Position, Product, PurchaseContext } from "./shop.js";
import { collect } from "./source.js";

export interface RefreshedContext extends Context {
    readonly page: Page;
}

export interface ManuallyRefreshedContext extends Context {
    readonly manualNumber: number;
    readonly price: number;
}

export interface PurchasedContext extends PurchaseContext {
    readonly position: Position;
    readonly price: number;
    readonly delivery: Product;
}

export interface UpgradedContext extends Context {
    readonly previousLevel: number;
    readonly level: number;
    readonly price: number;
}

export interface Hooks<C extends Context> {
    readonly beforeStock?: readonly Hook<C, Page>[];
    readonly refreshed?: readonly Hook<C & RefreshedContext>[];
    readonly manuallyRefreshed?: readonly Hook<C & ManuallyRefreshedContext>[];
    readonly purchased?: readonly Hook<C & PurchasedContext>[];
    readonly upgraded?: readonly Hook<C & UpgradedContext>[];
}

export function dispatch<C extends Context, T>(
    match: MatchState,
    context: C,
    value: T,
    select: <H extends Context>(hooks: Hooks<H>) => readonly Hook<H & C, T>[] | undefined,
): Result<T> {
    const candidates = collect(match, context.player, ({ hooks }, _, resolve) => {
        const entries = hooks && select(hooks);

        return (entries ?? []).map((hook) => ({
            priority: hook.priority,
            invoke(state: MatchState, current: T) {
                const source = resolve(state);
                if (!source) {
                    return;
                }

                return invokeHook(state, hook, { ...source, ...context }, current);
            },
        }));
    });

    for (const candidate of ordered(candidates)) {
        const result = candidate.invoke(match, value);
        if (result) {
            match = result.state;
            value = result.value;
        }
    }

    return { state: match, value };
}

export function notify<C extends Context>(
    match: MatchState,
    context: C,
    select: <H extends Context>(hooks: Hooks<H>) => readonly Hook<H & C>[] | undefined,
): MatchState {
    return dispatch(match, context, undefined, select).state;
}

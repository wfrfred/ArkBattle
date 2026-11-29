import { appendEvents, type Event, type State } from "./state.js";

declare const payloadType: unique symbol;
declare const contentEventType: unique symbol;

export interface ContentEventKey<P extends object> {
    readonly id: string;
    readonly [payloadType]: (payload: P) => P;
}

export interface ContentEvent {
    readonly type: "CONTENT";
    readonly key: { readonly id: string };
    readonly tick: number;
    readonly payload: unknown;
    readonly [contentEventType]: true;
}

export type TypedContentEvent<P extends object> = ContentEvent & {
    readonly key: ContentEventKey<P>;
    readonly payload: P;
};

export function defineEvent<P extends object>(id: string): ContentEventKey<P> {
    return { id } as ContentEventKey<P>;
}

export function emitEvent<P extends object>(
    battle: State,
    key: ContentEventKey<P>,
    payload: NoInfer<P>,
): State {
    const event = { type: "CONTENT", key, tick: battle.tick, payload } as TypedContentEvent<P>;

    return appendEvents(battle, [event]);
}

export function isContentEvent<P extends object>(
    event: Event,
    key: ContentEventKey<P>,
): event is TypedContentEvent<P> {
    return event.type === "CONTENT" && event.key === key;
}

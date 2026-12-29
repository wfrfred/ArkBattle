declare const identity: unique symbol;
declare const referent: unique symbol;

export interface Identified<S, I extends object> {
    readonly [identity]?: I;
    readonly ref: Ref<S, Identified<S, I>>;
}

export type Identity<T> = typeof identity extends keyof T
    ? T extends { readonly [identity]?: infer I extends object }
        ? I
        : never
    : never;

export interface Phantom<out T> {
    readonly [referent]: T;
}

export type Ref<S, T> = Identity<T> &
    Phantom<T> & {
        readonly get: (this: object, state: S) => T | undefined;
    };

export function createRef<S, T extends Identified<S, object>>(
    identity: Identity<T>,
    get: Ref<S, T>["get"],
): Ref<S, T> {
    return { ...identity, get } as Ref<S, T>;
}

export function ref<S, T>(self: T & Identified<S, object>): Ref<S, T> {
    return self.ref as Ref<S, T>;
}

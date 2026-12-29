import { type Entry, set, remove } from "./collection/entries.js";

declare const entryType: unique symbol;
declare const ownerType: unique symbol;

export interface Key<H extends Entry, Owner extends object = object> {
    readonly name: string;
    readonly [entryType]: (entry: H) => H;
    readonly [ownerType]: (owner: Owner) => Owner;
}

export function key<H extends Entry, Owner extends object = object>(name: string): Key<H, Owner> {
    return { name } as Key<H, Owner>;
}

export type Exclusion = readonly [key: Key<any, any>, id: string | null];

export interface Options {
    readonly exclude: readonly Exclusion[];
}

export function excluded(options: Options | null, reference: Key<any, any>, id: string): boolean {
    return (
        options?.exclude.some(
            ([key, excludedId]) => key === reference && (excludedId === null || excludedId === id),
        ) ?? false
    );
}

export class Hooks {
    readonly #entries: ReadonlyMap<object, readonly Entry[]>;

    private constructor(entries: ReadonlyMap<object, readonly Entry[]>) {
        this.#entries = entries;
    }

    static empty(): Hooks {
        return new Hooks(new Map());
    }

    get<H extends Entry, Owner extends object>(reference: Key<H, Owner>): readonly H[] {
        return (this.#entries.get(reference) ?? []) as readonly H[];
    }

    find<H extends Entry, Owner extends object>(
        reference: Key<H, Owner>,
        id: string,
    ): H | undefined {
        return this.get(reference).find((entry) => entry.id === id);
    }

    set<H extends Entry, Owner extends object>(reference: Key<H, Owner>, entry: NoInfer<H>): Hooks {
        const previous = this.get(reference);
        const entries = set(previous, entry);
        if (entries === previous) {
            return this;
        }

        const next = new Map(this.#entries);
        next.set(reference, entries);

        return new Hooks(next);
    }

    remove<H extends Entry, Owner extends object>(reference: Key<H, Owner>, id: string): Hooks {
        const previous = this.get(reference);
        const entries = remove(previous, id);
        if (entries === previous) {
            return this;
        }

        const next = new Map(this.#entries);
        if (entries.length === 0) {
            next.delete(reference);
        } else {
            next.set(reference, entries);
        }

        return new Hooks(next);
    }

    merge(other: Hooks): Hooks {
        const next = new Map(this.#entries);
        let changed = false;

        for (const [reference, additions] of other.#entries) {
            const previous = next.get(reference) ?? [];
            const entries = additions.reduce<readonly Entry[]>(set, previous);
            if (entries !== previous) {
                next.set(reference, entries);
                changed = true;
            }
        }

        return changed ? new Hooks(next) : this;
    }
}

interface Result<S, T> {
    readonly state: S;
    readonly value: T;
}

export interface Hook<S, C, T = void> {
    readonly id: string;
    readonly priority: number;
    readonly accepts?: (state: S, context: C, current: T) => boolean;
    readonly invoke: (state: S, context: C, current: T) => Result<S, T>;
}

export interface DispatchOptions<S, C, T> {
    readonly candidates: (state: S) => readonly Hook<S, C, T>[];
    readonly find: (state: S, id: string) => Hook<S, C, T> | undefined;
    readonly stop?: (state: S, current: T) => boolean;
}

export function dispatch<S, C, T>(
    state: S,
    context: C,
    initial: T,
    options: DispatchOptions<S, C, T>,
): Result<S, T> {
    let current = initial;
    const candidates = [...options.candidates(state)]
        .sort((left, right) => right.priority - left.priority)
        .map(({ id }) => id);

    for (const id of candidates) {
        if (options.stop?.(state, current)) {
            break;
        }

        const hook = options.find(state, id);
        if (hook === undefined || hook.accepts?.(state, context, current) === false) {
            continue;
        }

        const result = hook.invoke(state, context, current);
        state = result.state;
        current = result.value;
    }

    return { state, value: current };
}

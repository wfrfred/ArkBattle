import type { PersistentMap } from "./persistent-map.js";

const branches = 32;
const strides = Array.from({ length: 12 }, (_, depth) => branches ** depth);

type Node<T> = readonly (T | Node<T> | undefined)[];

function digit(key: number, depth: number): number {
    return Math.floor(key / strides[depth]!) % branches;
}

function write<T>(node: Node<T> | undefined, depth: number, key: number, value: T): Node<T> {
    const slot = digit(key, depth);
    const next = node?.slice() ?? [];
    next[slot] =
        depth === 0 ? value : write(node?.[slot] as Node<T> | undefined, depth - 1, key, value);

    return next;
}

function erase<T>(node: Node<T>, depth: number, key: number): Node<T> | undefined {
    const slot = digit(key, depth);
    const next = node.slice();
    next[slot] = depth === 0 ? undefined : erase(node[slot] as Node<T>, depth - 1, key);

    return next.some((value) => value !== undefined) ? next : undefined;
}

class RadixArray<T> {
    readonly #root: Node<T> | undefined;
    readonly #depth: number;
    readonly size: number;

    constructor(root?: Node<T>, depth = 0, size = 0) {
        this.#root = root;
        this.#depth = depth;
        this.size = size;
    }

    get(key: number): T | undefined {
        if (key >= strides[this.#depth + 1]!) {
            return undefined;
        }

        let value: Node<T> | T | undefined = this.#root;

        for (let depth = this.#depth; depth >= 0; depth--) {
            if (value === undefined) {
                return undefined;
            }

            value = (value as Node<T>)[digit(key, depth)];
        }

        return value as T | undefined;
    }

    set(key: number, value: T): RadixArray<T> {
        const before = this.get(key);
        if (Object.is(before, value)) {
            return this;
        }

        let root = this.#root;
        let depth = this.#depth;

        while (key >= strides[depth + 1]!) {
            if (root !== undefined) {
                root = [root];
            }

            depth++;
        }

        return new RadixArray(
            write(root, depth, key, value),
            depth,
            this.size + (before === undefined ? 1 : 0),
        );
    }

    delete(key: number): RadixArray<T> {
        if (this.get(key) === undefined) {
            return this;
        }

        let root = erase(this.#root!, this.#depth, key);
        if (root === undefined) {
            return new RadixArray();
        }

        let depth = this.#depth;

        while (
            depth > 0 &&
            root[0] !== undefined &&
            !root.some((value, index) => index !== 0 && value !== undefined)
        ) {
            root = root[0] as Node<T>;
            depth--;
        }

        return new RadixArray(root, depth, this.size - 1);
    }

    *values<R>(project: (value: T) => R): Generator<R, undefined, unknown> {
        if (this.#root === undefined) {
            return;
        }

        const nodes = [this.#root];
        const positions = [0];
        let level = 0;

        while (level >= 0) {
            const node = nodes[level]!;
            const slot = positions[level]!++;
            if (slot >= node.length) {
                level--;
                continue;
            }

            const value = node[slot];
            if (value === undefined) {
                continue;
            }
            if (level === this.#depth) {
                yield project(value as T);
            } else {
                level++;
                nodes[level] = value as Node<T>;
                positions[level] = 0;
            }
        }
    }
}

function isObjectKey(key: unknown): key is object {
    return (typeof key === "object" && key !== null) || typeof key === "function";
}

class KeySpace<K> {
    readonly #objects = new WeakMap<object, number>();
    readonly #primitives = new Map<K, number>();
    #next = 0;

    get(key: K): number | undefined {
        return isObjectKey(key) ? this.#objects.get(key) : this.#primitives.get(key);
    }

    ensure(key: K): number {
        const found = this.get(key);
        if (found !== undefined) {
            return found;
        }

        const token = this.#next++;
        if (isObjectKey(key)) {
            this.#objects.set(key, token);
        } else {
            this.#primitives.set(key, token);
        }

        return token;
    }
}

interface Entry<K, V> {
    readonly key: K;
    readonly value: V;
}

function unwrap<K, V>(entry: Entry<K, V>): V {
    return entry.value;
}

function unwrapKey<K, V>(entry: Entry<K, V>): K {
    return entry.key;
}

function unwrapEntry<K, V>(entry: Entry<K, V>): [K, V] {
    return [entry.key, entry.value];
}

class OrderedRadixMap<K, V> implements PersistentMap<K, V> {
    readonly #keys: KeySpace<K>;
    readonly #index: RadixArray<number>;
    readonly #ordered: RadixArray<Entry<K, V>>;
    readonly #nextSlot: number;

    constructor(
        keys: KeySpace<K>,
        index: RadixArray<number>,
        ordered: RadixArray<Entry<K, V>>,
        nextSlot = 0,
    ) {
        this.#keys = keys;
        this.#index = index;
        this.#ordered = ordered;
        this.#nextSlot = nextSlot;
    }

    get size(): number {
        return this.#ordered.size;
    }

    get(key: K): V | undefined {
        const token = this.#keys.get(key);
        const slot = token === undefined ? undefined : this.#index.get(token);

        return slot === undefined ? undefined : this.#ordered.get(slot)!.value;
    }

    has(key: K): boolean {
        const token = this.#keys.get(key);

        return token !== undefined && this.#index.get(token) !== undefined;
    }

    set(key: K, value: V): PersistentMap<K, V> {
        if (key === 0) {
            key = 0 as K;
        }

        const token = this.#keys.ensure(key);
        const slot = this.#index.get(token);
        if (slot !== undefined) {
            const previous = this.#ordered.get(slot)!;
            if (Object.is(previous.value, value)) {
                return this;
            }

            return new OrderedRadixMap(
                this.#keys,
                this.#index,
                this.#ordered.set(slot, { key: previous.key, value }),
                this.#nextSlot,
            );
        }

        return new OrderedRadixMap(
            this.#keys,
            this.#index.set(token, this.#nextSlot),
            this.#ordered.set(this.#nextSlot, { key, value }),
            this.#nextSlot + 1,
        );
    }

    delete(key: K): PersistentMap<K, V> {
        const token = this.#keys.get(key);
        const slot = token === undefined ? undefined : this.#index.get(token);
        if (token === undefined || slot === undefined) {
            return this;
        }

        return new OrderedRadixMap(
            this.#keys,
            this.#index.delete(token),
            this.#ordered.delete(slot),
            this.#nextSlot,
        );
    }

    entries(): MapIterator<[K, V]> {
        return this.#ordered.values(unwrapEntry);
    }

    values(): MapIterator<V> {
        return this.#ordered.values(unwrap);
    }

    keys(): MapIterator<K> {
        return this.#ordered.values(unwrapKey);
    }

    [Symbol.iterator](): MapIterator<[K, V]> {
        return this.entries();
    }

    forEach(
        callbackfn: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
        thisArg?: unknown,
    ): void {
        for (const [key, value] of this) {
            callbackfn.call(thisArg, value, key, this);
        }
    }
}

export function radixMap<K, V>(): PersistentMap<K, V> {
    return new OrderedRadixMap(new KeySpace<K>(), new RadixArray(), new RadixArray());
}

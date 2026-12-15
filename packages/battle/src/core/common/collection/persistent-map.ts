export interface PersistentMap<K, V> extends ReadonlyMap<K, V> {
    set(key: K, value: V): PersistentMap<K, V>;
    delete(key: K): PersistentMap<K, V>;
}

class NativeMap<K, V> implements PersistentMap<K, V> {
    readonly #entries: ReadonlyMap<K, V>;

    constructor(entries: ReadonlyMap<K, V> = new Map()) {
        this.#entries = entries;
    }

    get size(): number {
        return this.#entries.size;
    }

    get(key: K): V | undefined {
        return this.#entries.get(key);
    }

    has(key: K): boolean {
        return this.#entries.has(key);
    }

    set(key: K, value: V): PersistentMap<K, V> {
        if (Object.is(this.#entries.get(key), value) && this.#entries.has(key)) {
            return this;
        }

        return new NativeMap(new Map(this.#entries).set(key, value));
    }

    delete(key: K): PersistentMap<K, V> {
        if (!this.#entries.has(key)) {
            return this;
        }

        const entries = new Map(this.#entries);
        entries.delete(key);

        return new NativeMap(entries);
    }

    entries(): MapIterator<[K, V]> {
        return this.#entries.entries();
    }

    keys(): MapIterator<K> {
        return this.#entries.keys();
    }

    values(): MapIterator<V> {
        return this.#entries.values();
    }

    [Symbol.iterator](): MapIterator<[K, V]> {
        return this.entries();
    }

    forEach(
        callbackfn: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
        thisArg?: unknown,
    ): void {
        for (const [key, value] of this.#entries) {
            callbackfn.call(thisArg, value, key, this);
        }
    }
}

export function nativeMap<K, V>(): PersistentMap<K, V> {
    return new NativeMap<K, V>();
}

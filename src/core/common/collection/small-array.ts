import type { PersistentMap } from "./persistent-map.js";

class SmallArrayMap<K, V> implements PersistentMap<K, V> {
    readonly #keys: readonly K[];
    readonly #values: readonly V[];

    constructor(keys: readonly K[] = [], values: readonly V[] = []) {
        this.#keys = keys;
        this.#values = values;
    }

    get size(): number {
        return this.#keys.length;
    }

    #indexOf(key: K): number {
        return key === key
            ? this.#keys.indexOf(key)
            : this.#keys.findIndex((current) => current !== current);
    }

    get(key: K): V | undefined {
        const index = this.#indexOf(key);

        return index < 0 ? undefined : this.#values[index];
    }

    has(key: K): boolean {
        return this.#indexOf(key) >= 0;
    }

    set(key: K, value: V): PersistentMap<K, V> {
        const index = this.#indexOf(key);
        if (index >= 0) {
            if (Object.is(this.#values[index], value)) {
                return this;
            }

            const values = this.#values.slice();
            values[index] = value;

            return new SmallArrayMap(this.#keys, values);
        }

        const keys = this.#keys.slice();
        const values = this.#values.slice();
        keys.push(key === 0 ? (0 as K) : key);
        values.push(value);

        return new SmallArrayMap(keys, values);
    }

    delete(key: K): PersistentMap<K, V> {
        const index = this.#indexOf(key);
        if (index < 0) {
            return this;
        }

        const keys = this.#keys.slice();
        const values = this.#values.slice();
        keys.splice(index, 1);
        values.splice(index, 1);

        return new SmallArrayMap(keys, values);
    }

    *entries(): MapIterator<[K, V]> {
        for (let i = 0; i < this.#keys.length; i++) {
            yield [this.#keys[i]!, this.#values[i]!];
        }
    }

    keys(): MapIterator<K> {
        return this.#keys.values();
    }

    values(): MapIterator<V> {
        return this.#values.values();
    }

    [Symbol.iterator](): MapIterator<[K, V]> {
        return this.entries();
    }

    forEach(
        callbackfn: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
        thisArg?: unknown,
    ): void {
        for (let i = 0; i < this.#keys.length; i++) {
            callbackfn.call(thisArg, this.#values[i]!, this.#keys[i]!, this);
        }
    }
}

export function smallArrayMap<K, V>(): PersistentMap<K, V> {
    return new SmallArrayMap<K, V>();
}

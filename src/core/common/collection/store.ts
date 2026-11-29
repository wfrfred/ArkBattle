import * as query from "../query.js";
import { nativeMap, type PersistentMap } from "./persistent-map.js";

export class Store<K, V> {
    readonly #entries: PersistentMap<K, V>;

    private constructor(entries: PersistentMap<K, V>) {
        this.#entries = entries;
    }

    static empty<K, V>(create: () => PersistentMap<K, V> = nativeMap): Store<K, V> {
        return new Store(create());
    }

    get size(): number {
        return this.#entries.size;
    }

    get(key: K): V | undefined {
        return this.#entries.get(key);
    }

    keys(): query.Query<K> {
        return query.create(() => this.#entries.keys());
    }

    values(): query.Query<V> {
        return query.create(() => this.#entries.values());
    }

    add(key: K, value: V): Store<K, V> {
        if (this.#entries.has(key)) {
            throw new RangeError("duplicate store key");
        }

        return new Store(this.#entries.set(key, value));
    }

    replace(key: K, value: V): Store<K, V> {
        if (!this.#entries.has(key)) {
            throw new RangeError("unknown store key");
        }

        const entries = this.#entries.set(key, value);

        return entries === this.#entries ? this : new Store(entries);
    }

    remove(key: K): Store<K, V> {
        if (!this.#entries.has(key)) {
            throw new RangeError("unknown store key");
        }

        return new Store(this.#entries.delete(key));
    }
}

// Experimental persistent map for tiny collections. Parallel key/value arrays
// allow replacement to share the keys and iteration to use native iterators.
class SmallArrayMap {
    #keys;
    #values;

    constructor(keys = [], values = []) {
        this.#keys = keys;
        this.#values = values;
    }

    get size() {
        return this.#keys.length;
    }

    #indexOf(key) {
        // The Map key contract is SameValueZero, unlike Array.indexOf for NaN.
        return key === key
            ? this.#keys.indexOf(key)
            : this.#keys.findIndex((current) => current !== current);
    }

    get(key) {
        const index = this.#indexOf(key);
        return index < 0 ? undefined : this.#values[index];
    }

    has(key) {
        return this.#indexOf(key) >= 0;
    }

    set(key, value) {
        const index = this.#indexOf(key);
        if (index >= 0) {
            if (Object.is(this.#values[index], value)) return this;
            const values = this.#values.slice();
            values[index] = value;
            return new SmallArrayMap(this.#keys, values);
        }
        const keys = this.#keys.slice();
        const values = this.#values.slice();
        keys.push(key === 0 ? 0 : key);
        values.push(value);
        return new SmallArrayMap(keys, values);
    }

    delete(key) {
        const index = this.#indexOf(key);
        if (index < 0) return this;
        const keys = this.#keys.slice();
        const values = this.#values.slice();
        keys.splice(index, 1);
        values.splice(index, 1);
        return new SmallArrayMap(keys, values);
    }

    *entries() {
        for (let i = 0; i < this.#keys.length; i++) yield [this.#keys[i], this.#values[i]];
    }

    keys() {
        return this.#keys.values();
    }

    values() {
        return this.#values.values();
    }
}

export const smallArrayCandidate = { id: "small-array", create: () => new SmallArrayMap() };

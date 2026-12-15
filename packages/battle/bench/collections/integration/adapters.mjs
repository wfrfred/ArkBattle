// A cloned Map is a private mutable draft until its publication in Core.
// Each write swaps an immutable root; cloning and iterator acquisition pin
// the old root without eagerly copying or consuming entries.
export class DraftMap {
    #root;

    constructor(root) {
        this.#root = root;
    }

    clone() {
        return new DraftMap(this.#root);
    }

    get size() {
        return this.#root.size;
    }

    get(key) {
        return this.#root.get(key);
    }

    has(key) {
        return this.#root.has(key);
    }

    set(key, value) {
        this.#root = this.#root.set(key, value);
        return this;
    }

    delete(key) {
        const next = this.#root.delete(key);
        if (next === this.#root) return false;
        this.#root = next;
        return true;
    }

    keys() {
        return this.#root.keys();
    }

    values() {
        return this.#root.values();
    }

    entries() {
        return this.#root.entries();
    }

    forEach(callback, thisArg) {
        for (const [key, value] of this.#root.entries()) callback.call(thisArg, value, key, this);
    }

    [Symbol.iterator]() {
        return this.#root.entries();
    }
}

// Experimental candidates already have persistent writes but lack the full
// ReadonlyMap surface. The production Store consumes this same root contract;
// no separate experimental Store is needed.
export class CandidateMap {
    #entries;

    constructor(entries) {
        this.#entries = entries;
    }

    get size() {
        return this.#entries.size;
    }

    get(key) {
        return this.#entries.get(key);
    }

    has(key) {
        return this.#entries.has(key);
    }

    keys() {
        return this.#entries.keys();
    }

    values() {
        return this.#entries.values();
    }

    entries() {
        return this.#entries.entries();
    }

    set(key, value) {
        const next = this.#entries.set(key, value);
        return next === this.#entries ? this : new CandidateMap(next);
    }

    delete(key) {
        const next = this.#entries.delete(key);
        return next === this.#entries ? this : new CandidateMap(next);
    }

    forEach(callback, thisArg) {
        for (const [key, value] of this.#entries.entries())
            callback.call(thisArg, value, key, this);
    }

    [Symbol.iterator]() {
        return this.entries();
    }
}
